import { NextRequest, NextResponse } from "next/server";
import { db } from "@/config/firebase";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { auth } from "@clerk/nextjs/server";
import { normalizeEmail } from "@/lib/user-lookup";
import { getAadhaarSides } from "@/lib/aadhaar";

type AssetKind = "front" | "back" | "photo" | "signed" | "signature";

const ALLOWED_IMAGE_PROTOCOLS = new Set(["https:", "http:"]);

/**
 * GET /api/bookings/[id]/declaration-assets?asset=front|back|photo|signed
 * Streams only stored booking verification images same-origin for PDF rendering.
 */
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { userId } = await auth();
        const session = await getServerSession(authOptions);

        if (!userId && !session?.user?.email) {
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

        if (!userId) {
            const bookingEmail = normalizeEmail(String(booking.email || ""));
            const sessionEmail = normalizeEmail(session?.user?.email || "");
            if (!bookingEmail || bookingEmail !== sessionEmail) {
                return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

        const parsedUrl = new URL(targetUrl);
        if (!ALLOWED_IMAGE_PROTOCOLS.has(parsedUrl.protocol)) {
            return NextResponse.json({ error: "Unsupported asset URL" }, { status: 400 });
        }

        const upstream = await fetch(parsedUrl.toString(), {
            signal: AbortSignal.timeout(15000),
        });

        if (!upstream.ok) {
            return NextResponse.json(
                { error: "Unable to fetch asset bytes" },
                { status: 502 }
            );
        }

        const contentType = upstream.headers.get("content-type") || "image/jpeg";
        if (!contentType.startsWith("image/")) {
            return NextResponse.json({ error: "Asset is not an image" }, { status: 415 });
        }

        const buffer = await upstream.arrayBuffer();
        return new NextResponse(buffer, {
            status: 200,
            headers: {
                "Content-Type": contentType,
                "Cache-Control": "private, max-age=300",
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
