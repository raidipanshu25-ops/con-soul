import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { getServerSession } from "next-auth";
import { authOptions } from "@/backend/lib/auth";
import Razorpay from "razorpay";
import { dispatchBookingEmailAndLog } from "@/backend/lib/booking-email-dispatch";
import { verifyRazorpaySignature } from "@/backend/lib/razorpay";
import { normalizeEmail } from "@/backend/lib/user-lookup";

// POST /api/bookings/[id]/pay-remaining - Process remaining payment for a partial booking
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const session = await getServerSession(authOptions);
        if (!session || !session.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const sessionEmail = normalizeEmail(session.user.email);
        const { id } = await params;
        const body = await request.json();
        const { razorpayPaymentId, razorpayOrderId, razorpaySignature } = body;

        if (
            typeof razorpayPaymentId !== "string" || !razorpayPaymentId ||
            typeof razorpayOrderId !== "string" || !razorpayOrderId ||
            typeof razorpaySignature !== "string" || !razorpaySignature
        ) {
            return NextResponse.json(
                { error: "Missing payment fields" },
                { status: 400 }
            );
        }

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
            razorpayOrderId,
            razorpayPaymentId,
            razorpaySignature,
            keySecret
        )) {
            return NextResponse.json(
                { error: "Invalid payment signature. Payment verification failed." },
                { status: 400 }
            );
        }

        const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
        const payment = await razorpay.payments.fetch(razorpayPaymentId);

        if (
            payment.order_id !== razorpayOrderId ||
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

        const bookingRef = db.collection("bookings").doc(id);
        const processedPaymentRef = db.collection("processedPayments").doc(razorpayPaymentId);

        let totalAmount = 0;
        let tripId = "";
        let seatNumber = "";
        let bookingEmail = "";
        let bookingFullName = "";

        await db.runTransaction(async (t) => {
            const [existingPaymentDoc, bookingDoc] = await Promise.all([
                t.get(processedPaymentRef),
                t.get(bookingRef),
            ]);

            if (existingPaymentDoc.exists) {
                throw new Error("PAYMENT_ALREADY_PROCESSED");
            }
            if (!bookingDoc.exists) {
                throw new Error("BOOKING_NOT_FOUND");
            }

            const booking = bookingDoc.data() || {};

            if (normalizeEmail(String(booking.email || "")) !== sessionEmail) {
                throw new Error("FORBIDDEN");
            }

            if (booking.status === "rejected" || booking.status === "cancelled") {
                throw new Error("BOOKING_INACTIVE");
            }

            if (booking.paymentStatus !== "partial" && booking.paymentStatus !== "unpaid") {
                throw new Error("ALREADY_PAID");
            }

            totalAmount = Number(booking.amount) || 0;
            const currentPaid = Number(booking.amountPaid) || 0;
            const remainingPaise = Math.round((totalAmount - currentPaid) * 100);

            if (remainingPaise <= 0 || paidPaise !== remainingPaise) {
                throw new Error("AMOUNT_MISMATCH");
            }

            tripId = String(booking.tripId || "");
            bookingEmail = String(booking.email || "");
            bookingFullName = String(booking.fullName || "Traveler");

            const existingSeat = typeof booking.seatNumber === "string" ? booking.seatNumber.trim() : "";
            if (existingSeat) {
                seatNumber = existingSeat;
            } else if (tripId) {
                const confirmedBookings = await t.get(
                    db.collection("bookings")
                        .where("tripId", "==", tripId)
                        .where("status", "==", "confirmed")
                );
                seatNumber = String(confirmedBookings.size + 1);
            }

            const now = new Date().toISOString();
            t.set(processedPaymentRef, {
                bookingId: id,
                tripId,
                orderId: razorpayOrderId,
                amountPaise: paidPaise,
                email: sessionEmail,
                type: "remaining_payment",
                createdAt: now,
            });
            t.update(bookingRef, {
                amountPaid: totalAmount,
                paymentStatus: "paid",
                status: "confirmed",
                seatNumber,
                remainingRazorpayPaymentId: razorpayPaymentId,
                remainingRazorpayOrderId: razorpayOrderId,
                updatedAt: now,
            });
        });

        // Send booking confirmed email — awaited so Vercel lambda doesn't kill it before it sends
        const tripDoc = tripId ? await db.collection("trips").doc(tripId).get() : null;
        const tripData = tripDoc?.data();

        const emailResult = await dispatchBookingEmailAndLog({
            bookingRef,
            bookingId: id,
            email: bookingEmail,
            fullName: bookingFullName,
            tripData,
            amount: totalAmount,
            amountPaid: totalAmount,
            status: "confirmed",
            seatNumber,
            logPrefix: "[Pay-Remaining Email]",
        });

        return NextResponse.json({
            success: true,
            message: "Remaining payment processed successfully",
            emailSent: emailResult.ok,
            data: {
                id,
                amountPaid: totalAmount,
                paymentStatus: "paid",
                status: "confirmed",
                seatNumber,
            },
        });
    } catch (error) {
        if (error instanceof Error) {
            if (error.message === "PAYMENT_ALREADY_PROCESSED") {
                return NextResponse.json(
                    { error: "This payment has already been processed." },
                    { status: 409 }
                );
            }
            if (error.message === "BOOKING_NOT_FOUND") {
                return NextResponse.json({ error: "Booking not found" }, { status: 404 });
            }
            if (error.message === "FORBIDDEN") {
                return NextResponse.json({ error: "Forbidden" }, { status: 403 });
            }
            if (error.message === "BOOKING_INACTIVE") {
                return NextResponse.json(
                    { error: "Payment is unavailable for cancelled or rejected bookings" },
                    { status: 400 }
                );
            }
            if (error.message === "ALREADY_PAID") {
                return NextResponse.json(
                    { error: "This booking is already fully paid" },
                    { status: 400 }
                );
            }
            if (error.message === "AMOUNT_MISMATCH") {
                return NextResponse.json(
                    { error: "Paid amount does not match the remaining balance." },
                    { status: 400 }
                );
            }
        }
        console.error("Error processing remaining payment:", error);
        return NextResponse.json(
            { error: "Failed to process payment" },
            { status: 500 }
        );
    }
}
