import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { getServerSession } from "next-auth";
import { authOptions } from "@/backend/lib/auth";
import { z } from "zod";
import { normalizeEmail } from "@/backend/lib/user-lookup";
import { isAllowedImageUrl, isCallerAdmin } from "@/backend/lib/auth-guards";

const uploadAadhaarSchema = z.object({
    aadhaarFrontImage: z
        .string()
        .trim()
        .url("Valid Front Aadhaar image URL is required")
        .refine((val) => isAllowedImageUrl(val), "Front Aadhaar image must be on an allowed HTTPS host"),
    aadhaarBackImage: z
        .string()
        .trim()
        .url("Valid Back Aadhaar image URL is required")
        .refine((val) => isAllowedImageUrl(val), "Back Aadhaar image must be on an allowed HTTPS host"),
    aadhaarNo: z
        .string()
        .trim()
        .refine((val) => val === "" || /^\d{12}$/.test(val), {
            message: "Aadhaar number must be exactly 12 digits",
        })
        .optional(),
});

async function handleAadhaarUpdate(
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

        const booking = bookingDoc.data();

        // Non-admin callers may only update their own booking
        if (!isAdmin) {
            const bookingEmail = normalizeEmail(String(booking?.email || ""));
            const sessionEmail = normalizeEmail(session?.user?.email || "");
            if (!bookingEmail || bookingEmail !== sessionEmail) {
                return NextResponse.json({ error: "Forbidden" }, { status: 403 });
            }
        }

        if (booking?.status === "rejected") {
            return NextResponse.json(
                { error: "Cannot upload Aadhaar for a rejected booking" },
                { status: 400 }
            );
        }

        const body = await request.json();
        const parsed = uploadAadhaarSchema.safeParse(body);

        if (!parsed.success) {
            const fieldErrors = parsed.error.flatten().fieldErrors;
            const firstMessage =
                fieldErrors.aadhaarFrontImage?.[0] ||
                fieldErrors.aadhaarBackImage?.[0] ||
                fieldErrors.aadhaarNo?.[0] ||
                "Invalid Aadhaar upload data";
            return NextResponse.json(
                { error: firstMessage, details: fieldErrors },
                { status: 400 }
            );
        }

        const { aadhaarFrontImage, aadhaarBackImage, aadhaarNo } = parsed.data;
        const now = new Date().toISOString();

        const updates: Record<string, unknown> = {
            aadhaarFrontImage,
            aadhaarBackImage,
            aadhaarImage: aadhaarFrontImage,
            aadhaarUploadedAt: now,
            updatedAt: now,
        };

        if (aadhaarNo && aadhaarNo.trim().length === 12) {
            updates.aadhaarNo = aadhaarNo.trim();
        }

        await bookingRef.update(updates);

        return NextResponse.json({
            message: "Aadhaar front and back uploaded successfully",
            data: {
                id,
                aadhaarFrontImage,
                aadhaarBackImage,
                aadhaarImage: aadhaarFrontImage,
                aadhaarNo: (updates.aadhaarNo as string | undefined) ?? booking?.aadhaarNo ?? "",
                aadhaarUploadedAt: now,
            },
        });
    } catch (error: unknown) {
        console.error("Error updating booking Aadhaar:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to save Aadhaar documents" },
            { status: 500 }
        );
    }
}

/** POST /api/bookings/[id]/aadhaar — Save front and back Aadhaar images for a created booking */
export async function POST(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    return handleAadhaarUpdate(request, context);
}

/** PATCH /api/bookings/[id]/aadhaar — Update front and back Aadhaar images for a created booking */
export async function PATCH(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    return handleAadhaarUpdate(request, context);
}
