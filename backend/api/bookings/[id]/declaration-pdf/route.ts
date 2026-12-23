import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { db } from "@/backend/config/firebase";
import { authOptions } from "@/backend/lib/auth";
import { normalizeEmail } from "@/backend/lib/user-lookup";
import { getAadhaarSides, getAadhaarUploadState } from "@/frontend/lib/aadhaar";
import { isCallerAdmin } from "@/backend/lib/auth-guards";
import { type DeclarationDetails } from "@/frontend/lib/declaration";

const MAX_PDF_BYTES = 4 * 1024 * 1024; // 4 MB (fits safely inside Vercel body limits)
const CHUNK_CHAR_SIZE = 500_000; // ~375 KB raw per Firestore doc (well under 1 MB limit)

function sanitizeFilename(raw: string): string {
    const cleaned = raw
        .replace(/[\r\n"]/g, "")
        .replace(/[^a-zA-Z0-9._-]+/g, "-")
        .slice(0, 80);
    return cleaned.endsWith(".pdf") ? cleaned : `${cleaned || "declaration"}.pdf`;
}

function formatTripDates(startDate?: string, endDate?: string): string {
    if (!startDate) return "";
    const fmt = (val: string) => {
        const d = new Date(val);
        if (isNaN(d.getTime())) return "";
        return d.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    };
    const start = fmt(startDate);
    const end = endDate ? fmt(endDate) : "";
    if (!start) return "";
    return end ? `${start} – ${end}` : start;
}

/**
 * POST /api/bookings/[id]/declaration-pdf
 * Receives the auto-generated official Declaration PDF from the traveler on submission,
 * validates all mandatory fields & assets server-side, stores an immutable PDF copy +
 * snapshot in Firestore for the admin, and marks the declaration as "submitted".
 */
export async function POST(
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
        const bookingRef = db.collection("bookings").doc(id);
        const bookingDoc = await bookingRef.get();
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
            if (booking.declarationStatus === "verified") {
                return NextResponse.json(
                    { error: "Verified declarations cannot be modified" },
                    { status: 400 }
                );
            }
        }

        if (booking.status === "rejected" || booking.status === "cancelled") {
            return NextResponse.json(
                { error: "Declaration is unavailable for cancelled or rejected bookings" },
                { status: 400 }
            );
        }

        const formData = await request.formData();
        const file = formData.get("file") as File | null;
        const acceptedTerms = formData.get("acceptedTerms") === "true";
        const detailsRaw = formData.get("declarationDetails");

        if (!acceptedTerms) {
            return NextResponse.json(
                { error: "Please accept the self-declaration undertaking before submitting." },
                { status: 400 }
            );
        }

        if (!file || !(file instanceof File)) {
            return NextResponse.json(
                { error: "Declaration PDF file is required." },
                { status: 400 }
            );
        }

        if (file.size <= 0 || file.size > MAX_PDF_BYTES) {
            return NextResponse.json(
                { error: "Declaration PDF must be between 1 byte and 4 MB." },
                { status: 400 }
            );
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        // Verify PDF magic header (%PDF-)
        if (buffer.length < 5 || buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
            return NextResponse.json(
                { error: "Invalid PDF file." },
                { status: 400 }
            );
        }

        // Merge any newly provided declarationDetails with stored booking details
        let submittedDetails: DeclarationDetails = {};
        if (typeof detailsRaw === "string" && detailsRaw.trim()) {
            try {
                const parsed = JSON.parse(detailsRaw);
                if (parsed && typeof parsed === "object") {
                    submittedDetails = {
                        parentGuardianName: String(parsed.parentGuardianName || "").trim().slice(0, 120),
                        emergencyContactName: String(parsed.emergencyContactName || "").trim().slice(0, 120),
                        emergencyContactPhone: String(parsed.emergencyContactPhone || "").trim().slice(0, 30),
                        address: String(parsed.address || "").trim().slice(0, 300),
                        place: String(parsed.place || "").trim().slice(0, 100),
                    };
                }
            } catch {
                return NextResponse.json(
                    { error: "Invalid declaration details payload." },
                    { status: 400 }
                );
            }
        }

        const existingDetails =
            booking.declarationDetails && typeof booking.declarationDetails === "object"
                ? (booking.declarationDetails as DeclarationDetails)
                : {};
        const effectiveDetails: DeclarationDetails = {
            ...existingDetails,
            ...submittedDetails,
        };

        // Enforce all mandatory items server-side
        const missing: string[] = [];
        const aadhaarState = getAadhaarUploadState(booking);
        if (aadhaarState !== "complete") {
            missing.push(aadhaarState === "partial" ? "Aadhaar Back Side" : "Aadhaar Card (Front & Back)");
        }
        if (!effectiveDetails.parentGuardianName?.trim()) missing.push("Parent / Guardian Name");
        if (!effectiveDetails.emergencyContactName?.trim()) missing.push("Emergency Contact Name");
        const phoneDigits = String(effectiveDetails.emergencyContactPhone || "").replace(/\D/g, "");
        if (phoneDigits.length < 10) missing.push("Emergency Contact Phone (min 10 digits)");
        if (!effectiveDetails.address?.trim()) missing.push("Residential / Institute Address");
        if (!effectiveDetails.place?.trim()) missing.push("City / Place");
        if (!String(booking.passportPhotoUrl || "").trim()) missing.push("Passport Photo");
        if (!String(booking.travelerSignatureUrl || "").trim()) missing.push("Signature");

        if (missing.length > 0) {
            return NextResponse.json(
                { error: `Please complete all mandatory items before submitting: ${missing.join(", ")}` },
                { status: 400 }
            );
        }

        const tripDoc = booking.tripId
            ? await db.collection("trips").doc(String(booking.tripId)).get()
            : null;
        const tripData = tripDoc?.exists ? tripDoc.data() || {} : {};

        const { frontUrl, backUrl } = getAadhaarSides(booking);
        const now = new Date().toISOString();
        const copyId = `${id}_${Date.now()}`;
        const safeFilename = sanitizeFilename(
            file.name || `CONSOUL-Declaration-${String(booking.fullName || "traveler")}.pdf`
        );
        const pdfSha256 = crypto.createHash("sha256").update(buffer).digest("hex");
        const base64 = buffer.toString("base64");
        const chunkCount = Math.ceil(base64.length / CHUNK_CHAR_SIZE);

        const snapshot = {
            bookingId: id,
            fullName: String(booking.fullName || ""),
            email: normalizeEmail(String(booking.email || "")),
            mobileNo: String(booking.mobileNo || ""),
            aadhaarNo: String(booking.aadhaarNo || ""),
            tripTitle: String(tripData.title || "CONSOUL Expedition"),
            tripDestination: String(tripData.destination || ""),
            tripDates: formatTripDates(tripData.startDate, tripData.endDate),
            aadhaarFrontImage: frontUrl,
            aadhaarBackImage: backUrl,
            passportPhotoUrl: String(booking.passportPhotoUrl || ""),
            travelerSignatureUrl: String(booking.travelerSignatureUrl || ""),
            declarationDetails: effectiveDetails,
            clausesVersion: "v1",
            acceptedTermsAt: now,
        };

        // Store immutable PDF copy metadata + chunks in Firestore using a single batch
        const copyRef = db.collection("declarationCopies").doc(copyId);
        const batch = db.batch();

        batch.set(copyRef, {
            ...snapshot,
            tripId: String(booking.tripId || ""),
            pdfFilename: safeFilename,
            pdfSizeBytes: buffer.length,
            pdfSha256,
            pdfChunkCount: chunkCount,
            submittedAt: now,
            submittedBy: isAdmin ? "admin" : snapshot.email,
        });

        for (let i = 0; i < chunkCount; i++) {
            const chunkData = base64.slice(i * CHUNK_CHAR_SIZE, (i + 1) * CHUNK_CHAR_SIZE);
            batch.set(copyRef.collection("chunks").doc(String(i).padStart(4, "0")), {
                index: i,
                data: chunkData,
            });
        }

        const bookingUpdates = {
            declarationDetails: effectiveDetails,
            declarationPdfCopyId: copyId,
            declarationPdfSavedAt: now,
            declarationPdfFilename: safeFilename,
            declarationPdfSize: buffer.length,
            declarationSubmittedAt: now,
            declarationAcceptedAt: now,
            declarationSnapshot: snapshot,
            declarationStatus: "submitted",
            declarationAdminNote: "",
            updatedAt: now,
        };

        batch.update(bookingRef, bookingUpdates);
        await batch.commit();

        return NextResponse.json(
            {
                message: "Declaration submitted and copy saved to CONSOUL INDIA admin.",
                data: {
                    id,
                    passportPhotoUrl: String(booking.passportPhotoUrl || ""),
                    travelerSignatureUrl: String(booking.travelerSignatureUrl || ""),
                    declarationDetails: effectiveDetails,
                    signedDeclarationUrl: String(booking.signedDeclarationUrl || ""),
                    signedDeclarationUploadedAt: String(booking.signedDeclarationUploadedAt || ""),
                    declarationPdfCopyId: copyId,
                    declarationPdfSavedAt: now,
                    declarationPdfFilename: safeFilename,
                    declarationPdfSize: buffer.length,
                    declarationSubmittedAt: now,
                    declarationStatus: "submitted",
                    declarationAdminNote: "",
                    declarationVerifiedAt: String(booking.declarationVerifiedAt || ""),
                },
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("Error saving declaration PDF:", error);
        return NextResponse.json(
            { error: "Failed to submit declaration copy" },
            { status: 500 }
        );
    }
}

/**
 * GET /api/bookings/[id]/declaration-pdf?download=1
 * Serves the exact saved immutable Declaration PDF copy to the admin or booking owner.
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

        const copyId = String(booking.declarationPdfCopyId || "").trim();
        if (!copyId) {
            return NextResponse.json(
                { error: "No submitted declaration PDF copy found for this booking" },
                { status: 404 }
            );
        }

        const copyRef = db.collection("declarationCopies").doc(copyId);
        const [copyDoc, chunksSnap] = await Promise.all([
            copyRef.get(),
            copyRef.collection("chunks").orderBy("index", "asc").get(),
        ]);

        if (!copyDoc.exists || chunksSnap.empty) {
            return NextResponse.json(
                { error: "Saved declaration PDF copy is missing" },
                { status: 404 }
            );
        }

        const copyData = copyDoc.data() || {};
        const base64 = chunksSnap.docs.map((d) => String(d.data()?.data || "")).join("");
        const pdfBuffer = Buffer.from(base64, "base64");
        const filename = sanitizeFilename(String(copyData.pdfFilename || `CONSOUL-Declaration-${id}.pdf`));
        const asAttachment = request.nextUrl.searchParams.get("download") === "1";

        return new NextResponse(new Uint8Array(pdfBuffer), {
            status: 200,
            headers: {
                "Content-Type": "application/pdf",
                "Content-Disposition": `${asAttachment ? "attachment" : "inline"}; filename="${filename}"`,
                "Content-Length": String(pdfBuffer.length),
                "Cache-Control": "private, no-store",
                "X-Content-Type-Options": "nosniff",
            },
        });
    } catch (error) {
        console.error("Error serving saved declaration PDF:", error);
        return NextResponse.json(
            { error: "Failed to load saved declaration PDF" },
            { status: 500 }
        );
    }
}
