import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { FieldValue } from "firebase-admin/firestore";
import { getServerSession } from "next-auth";
import { authOptions } from "@/backend/lib/auth";
import Razorpay from "razorpay";
import { z } from "zod";
import { dispatchBookingEmailAndLog } from "@/backend/lib/booking-email-dispatch";
import { computeServerTripPricing, verifyRazorpaySignature } from "@/backend/lib/razorpay";
import { normalizeEmail } from "@/backend/lib/user-lookup";
import { isSafeHttpsUrl } from "@/backend/lib/auth-guards";

const bookingSchema = z.object({
    tripId: z.string().min(1, "Trip ID is required"),
    fullName: z.string().trim().min(3, "Full name must be at least 3 characters").max(120),
    email: z.string().email("Invalid email address"),
    mobileNo: z.string().regex(/^\d{10}$/, "Mobile number must be exactly 10 digits"),
    aadhaarNo: z.string().regex(/^\d{12}$/, "Aadhaar number must be exactly 12 digits"),
    aadhaarImage: z
        .string()
        .url("Valid Aadhaar image URL is required")
        .refine((val) => isSafeHttpsUrl(val), "Aadhaar image URL must use https://"),
    amount: z.number().positive("Amount must be positive").optional(),
    amountPaid: z.number().nonnegative("Amount paid cannot be negative").optional(),
    transportMode: z.enum(["3ac", "sleeper"]).optional(),
    // Razorpay payment fields
    razorpayPaymentId: z.string().min(1, "Razorpay Payment ID is required"),
    razorpayOrderId: z.string().min(1, "Razorpay Order ID is required"),
    razorpaySignature: z.string().min(1, "Razorpay Signature is required"),
});

// POST /api/bookings - Create a new booking after verified Razorpay payment
export async function POST(request: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        const body = await request.json();

        const sessionEmail = session?.user?.email ? normalizeEmail(session.user.email) : "";
        const requestEmail = typeof body?.email === "string" ? normalizeEmail(body.email) : "";

        if (!session || !sessionEmail || sessionEmail !== requestEmail) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const validationResult = bookingSchema.safeParse(body);
        if (!validationResult.success) {
            return NextResponse.json(
                {
                    error: "Validation failed",
                    details: validationResult.error.flatten().fieldErrors,
                },
                { status: 400 }
            );
        }

        const parsed = validationResult.data;
        const normalizedEmail = normalizeEmail(parsed.email);

        // Verify Razorpay payment signature AND fetch authoritative payment details from Razorpay
        const keyId = process.env.RAZORPAY_KEY_ID;
        const keySecret = process.env.RAZORPAY_KEY_SECRET;
        if (!keyId || !keySecret) {
            console.error("RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is not set");
            return NextResponse.json(
                { error: "Server configuration error" },
                { status: 500 }
            );
        }

        if (!verifyRazorpaySignature(
            parsed.razorpayOrderId,
            parsed.razorpayPaymentId,
            parsed.razorpaySignature,
            keySecret
        )) {
            return NextResponse.json(
                { error: "Invalid payment signature. Payment verification failed." },
                { status: 400 }
            );
        }

        const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
        const payment = await razorpay.payments.fetch(parsed.razorpayPaymentId);

        if (
            payment.order_id !== parsed.razorpayOrderId ||
            payment.currency !== "INR" ||
            (payment.status !== "captured" && payment.status !== "authorized")
        ) {
            return NextResponse.json(
                { error: "Payment could not be verified with payment provider." },
                { status: 400 }
            );
        }

        const paidPaise = Number(payment.amount);
        if (!Number.isFinite(paidPaise) || paidPaise <= 0) {
            return NextResponse.json(
                { error: "Invalid payment amount reported by provider." },
                { status: 400 }
            );
        }

        const tripRef = db.collection("trips").doc(parsed.tripId);
        const bookingRef = db.collection("bookings").doc();
        const processedPaymentRef = db.collection("processedPayments").doc(parsed.razorpayPaymentId);

        let tripData: Record<string, any> | undefined;
        let finalTotalAmount = 0;
        let finalAmountPaid = 0;
        let bookingStatus: "confirmed" | "registrationConfirmed" = "registrationConfirmed";
        let newBooking: Record<string, unknown> = {};

        await db.runTransaction(async (t) => {
            const [existingPaymentDoc, currentTripDoc] = await Promise.all([
                t.get(processedPaymentRef),
                t.get(tripRef),
            ]);

            if (existingPaymentDoc.exists) {
                throw new Error("PAYMENT_ALREADY_PROCESSED");
            }

            if (!currentTripDoc.exists) {
                throw new Error("TRIP_NOT_FOUND");
            }

            const currentTripData = currentTripDoc.data() || {};
            tripData = currentTripData;
            const currentParticipants = Number(currentTripData.currentParticipants) || 0;
            const maxParticipants = Number(currentTripData.maxParticipants) || 0;

            if (maxParticipants > 0 && currentParticipants >= maxParticipants) {
                throw new Error("TRIP_FULL");
            }

            const pricing = computeServerTripPricing(currentTripData, parsed.transportMode);
            finalTotalAmount = pricing.totalAmount;

            const validPaiseSet = new Set<number>([Math.round(pricing.totalAmount * 100)]);
            if (pricing.registrationPayable !== null) {
                validPaiseSet.add(Math.round(pricing.registrationPayable * 100));
            }

            if (!validPaiseSet.has(paidPaise)) {
                throw new Error("AMOUNT_MISMATCH");
            }

            finalAmountPaid = paidPaise / 100;
            const paymentStatus = finalAmountPaid >= finalTotalAmount ? "paid" : "partial";
            bookingStatus = paymentStatus === "paid" ? "confirmed" : "registrationConfirmed";
            const now = new Date().toISOString();

            newBooking = {
                tripId: parsed.tripId,
                fullName: parsed.fullName,
                email: normalizedEmail,
                mobileNo: parsed.mobileNo,
                aadhaarNo: parsed.aadhaarNo,
                aadhaarImage: parsed.aadhaarImage,
                ...(parsed.transportMode && { transportMode: parsed.transportMode }),
                amount: finalTotalAmount,
                amountPaid: finalAmountPaid,
                paymentStatus,
                razorpayPaymentId: parsed.razorpayPaymentId,
                razorpayOrderId: parsed.razorpayOrderId,
                razorpaySignature: parsed.razorpaySignature,
                createdAt: now,
                updatedAt: now,
                status: bookingStatus,
            };

            if (paymentStatus === "paid") {
                const confirmedBookings = await t.get(
                    db.collection("bookings")
                        .where("tripId", "==", parsed.tripId)
                        .where("status", "==", "confirmed")
                );
                newBooking.seatNumber = String(confirmedBookings.size + 1);
            }

            t.set(processedPaymentRef, {
                bookingId: bookingRef.id,
                tripId: parsed.tripId,
                orderId: parsed.razorpayOrderId,
                amountPaise: paidPaise,
                email: normalizedEmail,
                type: "new_booking",
                createdAt: now,
            });
            t.set(bookingRef, newBooking);
            t.update(tripRef, {
                currentParticipants: FieldValue.increment(1),
            });
        });

        // Send confirmation email — awaited so Vercel lambda doesn't kill it before it sends
        const emailResult = await dispatchBookingEmailAndLog({
            bookingRef,
            bookingId: bookingRef.id,
            email: normalizedEmail,
            fullName: parsed.fullName,
            tripData,
            amount: finalTotalAmount,
            amountPaid: finalAmountPaid,
            status: bookingStatus,
            seatNumber: newBooking.seatNumber as string | undefined,
            logPrefix: "[Booking Email]",
        });

        return NextResponse.json(
            {
                message: "Booking created successfully",
                id: bookingRef.id,
                emailSent: emailResult.ok,
                data: { id: bookingRef.id, ...newBooking },
            },
            { status: 201 }
        );
    } catch (error) {
        if (error instanceof Error) {
            if (error.message === "PAYMENT_ALREADY_PROCESSED") {
                return NextResponse.json(
                    { error: "This payment has already been used for a booking." },
                    { status: 409 }
                );
            }
            if (error.message === "TRIP_NOT_FOUND") {
                return NextResponse.json({ error: "Trip not found" }, { status: 404 });
            }
            if (error.message === "TRIP_FULL") {
                return NextResponse.json({ error: "Trip is fully booked" }, { status: 400 });
            }
            if (error.message === "AMOUNT_MISMATCH") {
                return NextResponse.json(
                    { error: "Paid amount does not match the trip price." },
                    { status: 400 }
                );
            }
        }
        console.error("Error creating booking:", error);
        return NextResponse.json(
            { error: "Failed to create booking" },
            { status: 500 }
        );
    }
}
