import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { getServerSession } from "next-auth";
import { authOptions } from "@/backend/lib/auth";
import { normalizeEmail } from "@/backend/lib/user-lookup";
import { getAadhaarSides } from "@/frontend/lib/aadhaar";
import { isAllowedImageUrl, isCallerAdmin } from "@/backend/lib/auth-guards";

type AssetKind = "front" | "back" | "photo" | "signed" | "signature";

const ALLOWED_RASTER_TYPES = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
]);
const MAX_ASSET_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * GET /api/bookings/[id]/declaration-assets?asset=front|back|photo|signed|signature
 * Streams only stored allowlisted HTTPS booking verification images same-origin for PDF rendering.
 */
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const isAdmin = await isCallerAdmin();
        const session = isAdmin ? null : await getServerSession(authOptions);

        if (!isAdmin && !session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id } = await params;
        const asset = request.nextUrl.searchParams.get("asset") as AssetKind | null;
        if (!asset || !["front", "back", "photo", "signed", "signature"].includes(asset)) {
            return NextResponse.json({ error: "Invalid asset query" }, { status: 400 });
        }

        const bookingDoc = await db.collection("bookings").doc(id).get();
        if (!bookingDoc.exists) {
            return NextResponse.json({ error: "Booking not found" }, { status: 404 });
        }

        const booking = bookingDoc.data() || {};

        if (!isAdmin) {
            const bookingEmail = normalizeEmail(String(booking.email || ""));
            const sessionEmail = normalizeEmail(session?.user?.email || "");
            if (!bookingEmail || bookingEmail !== sessionEmail) {
                return NextResponse.json({ error: "Forbidden" }, { status: 403 });
            }
        }

        const { frontUrl, backUrl } = getAadhaarSides(booking);
        const urlMap: Record<AssetKind, string> = {
            front: frontUrl,
            back: backUrl,
            photo: String(booking.passportPhotoUrl || "").trim(),
            signed: String(booking.signedDeclarationUrl || "").trim(),
            signature: String(booking.travelerSignatureUrl || "").trim(),
        };

        const targetUrl = urlMap[asset];
        if (!targetUrl) {
            return NextResponse.json({ error: "Asset not uploaded" }, { status: 404 });
        }

        if (!isAllowedImageUrl(targetUrl)) {
            return NextResponse.json({ error: "Unsupported asset host" }, { status: 400 });
        }

        const upstream = await fetch(targetUrl, {
            redirect: "manual",
            signal: AbortSignal.timeout(15000),
        });

        if (!upstream.ok) {
            return NextResponse.json(
                { error: "Unable to fetch asset bytes" },
                { status: 502 }
            );
        }

        const rawContentType = (upstream.headers.get("content-type") || "")
            .split(";")[0]
            .trim()
            .toLowerCase();
        if (!ALLOWED_RASTER_TYPES.has(rawContentType)) {
            return NextResponse.json({ error: "Unsupported image format" }, { status: 415 });
        }

        const contentLength = Number(upstream.headers.get("content-length") || "0");
        if (contentLength > MAX_ASSET_BYTES) {
            return NextResponse.json({ error: "Asset exceeds size limit" }, { status: 413 });
        }

        const buffer = await upstream.arrayBuffer();
        if (buffer.byteLength > MAX_ASSET_BYTES) {
            return NextResponse.json({ error: "Asset exceeds size limit" }, { status: 413 });
        }

        return new NextResponse(buffer, {
            status: 200,
            headers: {
                "Content-Type": rawContentType === "image/jpg" ? "image/jpeg" : rawContentType,
                "Cache-Control": "private, max-age=300",
                "X-Content-Type-Options": "nosniff",
            },
        });
    } catch (error) {
        console.error("Error streaming declaration asset:", error);
        return NextResponse.json(
            { error: "Failed to load declaration asset" },
            { status: 500 }
        );
    }
}
