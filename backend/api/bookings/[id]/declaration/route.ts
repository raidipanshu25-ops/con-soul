import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { getServerSession } from "next-auth";
import { authOptions } from "@/backend/lib/auth";
import { z } from "zod";
import { normalizeEmail } from "@/backend/lib/user-lookup";
import { getAadhaarSides } from "@/frontend/lib/aadhaar";
import { sendDeclarationStatusEmail } from "@/backend/lib/email";
import { isAllowedImageUrl, requireAdmin } from "@/backend/lib/auth-guards";

const declarationDetailsSchema = z
    .object({
        parentGuardianName: z.string().trim().max(120).optional(),
        emergencyContactName: z.string().trim().max(120).optional(),
        emergencyContactPhone: z.string().trim().max(30).optional(),
        address: z.string().trim().max(300).optional(),
        place: z.string().trim().max(100).optional(),
    })
    .optional();

const allowedImageUrlSchema = z
    .string()
    .trim()
    .url("Valid image URL is required")
    .refine((val) => isAllowedImageUrl(val), {
        message: "Image URL must be hosted on an allowed HTTPS image host",
    });

const declarationUpdateSchema = z.object({
    passportPhotoUrl: allowedImageUrlSchema.optional(),
    travelerSignatureUrl: allowedImageUrlSchema.optional(),
    signedDeclarationUrl: allowedImageUrlSchema.optional(),
    declarationDetails: declarationDetailsSchema,
    declarationStatus: z.enum(["pending", "submitted", "verified", "rejected"]).optional(),
    declarationAdminNote: z.string().trim().max(500).optional(),
});

async function handleDeclarationUpdate(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const adminCheck = await requireAdmin();
        const isAdmin = adminCheck.ok;
        const adminActor = adminCheck.ok
            ? adminCheck.source === "clerk"
                ? adminCheck.userId
                : adminCheck.email
            : "";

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

        if (booking.status === "rejected") {
            return NextResponse.json(
                { error: "Declaration is unavailable for rejected bookings" },
                { status: 400 }
            );
        }

        const body = await request.json();
        const parsed = declarationUpdateSchema.safeParse(body);

        if (!parsed.success) {
            const fieldErrors = parsed.error.flatten().fieldErrors;
            const firstMessage =
                fieldErrors.passportPhotoUrl?.[0] ||
                fieldErrors.travelerSignatureUrl?.[0] ||
                fieldErrors.signedDeclarationUrl?.[0] ||
                fieldErrors.declarationStatus?.[0] ||
                fieldErrors.declarationAdminNote?.[0] ||
                "Invalid declaration data";
            return NextResponse.json(
                { error: firstMessage, details: fieldErrors },
                { status: 400 }
            );
        }

        const data = parsed.data;
        const isAdminAction =
            data.declarationStatus === "verified" ||
            data.declarationStatus === "rejected" ||
            typeof data.declarationAdminNote === "string";

        if (isAdminAction && !isAdmin) {
            return NextResponse.json(
                { error: "Admin authorization is required to verify or reject declarations" },
                { status: 403 }
            );
        }

        const { frontUrl } = getAadhaarSides(booking);
        if ((data.passportPhotoUrl || data.travelerSignatureUrl || data.signedDeclarationUrl) && !frontUrl) {
            return NextResponse.json(
                { error: "Please upload your Aadhaar card first to generate and submit the declaration" },
                { status: 400 }
            );
        }

        const now = new Date().toISOString();
        const updates: Record<string, unknown> = {
            updatedAt: now,
        };

        if (data.passportPhotoUrl) {
            updates.passportPhotoUrl = data.passportPhotoUrl;
            if (!booking.declarationStatus) {
                updates.declarationStatus = "pending";
            }
        }

        if (data.travelerSignatureUrl) {
            updates.travelerSignatureUrl = data.travelerSignatureUrl;
            updates.travelerSignatureUploadedAt = now;
            if (!booking.declarationStatus) {
                updates.declarationStatus = "pending";
            }
        }

        if (data.declarationDetails) {
            const existingDetails =
                booking.declarationDetails && typeof booking.declarationDetails === "object"
                    ? booking.declarationDetails
                    : {};
            updates.declarationDetails = {
                ...existingDetails,
                ...data.declarationDetails,
            };
        }

        if (data.signedDeclarationUrl && !isAdmin) {
            const effectiveDetails = (updates.declarationDetails ||
                booking.declarationDetails ||
                {}) as Record<string, unknown>;
            const missing: string[] = [];
            if (!String(effectiveDetails.parentGuardianName || "").trim()) missing.push("Parent / Guardian Name");
            if (!String(effectiveDetails.emergencyContactName || "").trim()) missing.push("Emergency Contact Name");
            const phoneDigits = String(effectiveDetails.emergencyContactPhone || "").replace(/\D/g, "");
            if (!phoneDigits) missing.push("Emergency Contact Phone");
            else if (phoneDigits.length < 10) missing.push("Emergency Contact Phone (min 10 digits)");
            if (!String(effectiveDetails.address || "").trim()) missing.push("Residential / Institute Address");
            if (!String(effectiveDetails.place || "").trim()) missing.push("City / Place");

            if (missing.length > 0) {
                return NextResponse.json(
                    { error: `Please fill all mandatory declaration fields: ${missing.join(", ")}` },
                    { status: 400 }
                );
            }
        }

        if (data.signedDeclarationUrl) {
            updates.signedDeclarationUrl = data.signedDeclarationUrl;
            updates.signedDeclarationUploadedAt = now;
            updates.declarationStatus = "submitted";
            updates.declarationAdminNote = "";
        }

        if (isAdmin && data.declarationStatus) {
            const hasSavedDeclaration = Boolean(
                booking.declarationPdfCopyId ||
                booking.declarationPdfSavedAt ||
                booking.signedDeclarationUrl ||
                data.signedDeclarationUrl
            );
            if (data.declarationStatus === "verified" && !hasSavedDeclaration) {
                return NextResponse.json(
                    { error: "Cannot verify before the traveler submits their declaration" },
                    { status: 400 }
                );
            }

            updates.declarationStatus = data.declarationStatus;
            if (data.declarationStatus === "verified") {
                updates.declarationVerifiedAt = now;
                updates.declarationVerifiedBy = adminActor;
                updates.declarationAdminNote = data.declarationAdminNote || "";
            } else if (data.declarationStatus === "rejected") {
                updates.declarationAdminNote =
                    data.declarationAdminNote ||
                    "Please review your details, Aadhaar card, photo, or signature and resubmit your declaration.";
            } else if (typeof data.declarationAdminNote === "string") {
                updates.declarationAdminNote = data.declarationAdminNote;
            }
        }

        if (Object.keys(updates).length === 1) {
            return NextResponse.json(
                { error: "No declaration updates provided" },
                { status: 400 }
            );
        }

        await bookingRef.update(updates);

        const merged = { ...booking, ...updates };
        const prevDeclStatus = String(booking.declarationStatus || "");
        const prevDeclNote = String(booking.declarationAdminNote || "").trim();
        const nextDeclStatus = String(updates.declarationStatus || "");
        const nextDeclNote = String(updates.declarationAdminNote || "").trim();
        const shouldNotifyDeclaration =
            isAdmin &&
            (nextDeclStatus === "verified" || nextDeclStatus === "rejected") &&
            (nextDeclStatus !== prevDeclStatus ||
                (nextDeclStatus === "rejected" && nextDeclNote !== prevDeclNote));

        let emailSent: boolean | undefined;
        if (shouldNotifyDeclaration && booking.email) {
            const tripDoc = booking.tripId
                ? await db.collection("trips").doc(String(booking.tripId)).get()
                : null;
            const tripName = String(tripDoc?.data()?.title || tripDoc?.data()?.name || "Your Trip");
            const mailNow = new Date().toISOString();
            try {
                const mailRes = await sendDeclarationStatusEmail({
                    email: normalizeEmail(String(booking.email)),
                    fullName: String(booking.fullName || "Traveler"),
                    tripName,
                    bookingId: id,
                    status: nextDeclStatus as "verified" | "rejected",
                    adminNote: nextDeclNote || undefined,
                });
                await bookingRef
                    .update({
                        declarationEmailSentAt: mailNow,
                        lastEmailType: `declaration_${nextDeclStatus}`,
                        lastEmailProvider: mailRes.provider,
                        lastEmailAttemptAt: mailNow,
                        lastEmailError: null,
                    })
                    .catch(() => undefined);
                emailSent = true;
            } catch (mailErr) {
                const errMsg = mailErr instanceof Error ? mailErr.message : "Failed to send declaration email";
                console.error(`[Declaration Email] Failed for ${id}:`, mailErr);
                await bookingRef
                    .update({
                        lastEmailType: `declaration_${nextDeclStatus}`,
                        lastEmailAttemptAt: mailNow,
                        lastEmailError: errMsg,
                    })
                    .catch(() => undefined);
                emailSent = false;
            }
        }

        return NextResponse.json({
            message: "Declaration updated successfully",
            ...(emailSent !== undefined && { emailSent }),
            data: {
                id,
                passportPhotoUrl: merged.passportPhotoUrl || "",
                travelerSignatureUrl: merged.travelerSignatureUrl || "",
                declarationDetails: merged.declarationDetails || {},
                signedDeclarationUrl: merged.signedDeclarationUrl || "",
                signedDeclarationUploadedAt: merged.signedDeclarationUploadedAt || "",
                declarationPdfCopyId: merged.declarationPdfCopyId || "",
                declarationPdfSavedAt: merged.declarationPdfSavedAt || "",
                declarationPdfFilename: merged.declarationPdfFilename || "",
                declarationPdfSize: merged.declarationPdfSize || 0,
                declarationSubmittedAt: merged.declarationSubmittedAt || "",
                declarationStatus: merged.declarationStatus || "pending",
                declarationAdminNote: merged.declarationAdminNote || "",
                declarationVerifiedAt: merged.declarationVerifiedAt || "",
            },
        });
    } catch (error: unknown) {
        console.error("Error updating declaration:", error);
        return NextResponse.json(
            { error: "Failed to update declaration" },
            { status: 500 }
        );
    }
}

/** POST /api/bookings/[id]/declaration — Save photo, details, signed copy, or admin verification */
export async function POST(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    return handleDeclarationUpdate(request, context);
}

/** PATCH /api/bookings/[id]/declaration — Update photo, details, signed copy, or admin verification */
export async function PATCH(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    return handleDeclarationUpdate(request, context);
}
