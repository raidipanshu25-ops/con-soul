import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/backend/lib/auth";
import { db } from "@/backend/config/firebase";
import Razorpay from "razorpay";
import { normalizeEmail } from "@/backend/lib/user-lookup";
import { computeServerTripPricing } from "@/backend/lib/razorpay";

export const dynamic = "force-dynamic";

// POST /api/razorpay/order - Create a Razorpay Order
// Always calculates order amount server-side from Firestore trip/booking records.
export async function POST(request: NextRequest) {
    try {
        const keyId = process.env.RAZORPAY_KEY_ID;
        const keySecret = process.env.RAZORPAY_KEY_SECRET;

        if (!keyId || !keySecret) {
            console.error("Missing RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET environment variables");
            return NextResponse.json(
                { error: "Payment service is not configured. Please contact support." },
                { status: 500 }
            );
        }

        const razorpay = new Razorpay({
            key_id: keyId,
            key_secret: keySecret,
        });

        const session = await getServerSession(authOptions);

        if (!session || !session.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await request.json();
        const { tripId, bookingId, transportMode, paymentType } = body;

        if (!tripId || typeof tripId !== "string") {
            return NextResponse.json(
                { error: "tripId is required" },
                { status: 400 }
            );
        }

        // Verify trip exists
        const tripRef = db.collection("trips").doc(tripId);
        const tripDoc = await tripRef.get();

        if (!tripDoc.exists) {
            return NextResponse.json({ error: "Trip not found" }, { status: 404 });
        }

        const trip = tripDoc.data() || {};
        let orderAmount = 0;

        // If bookingId is provided, this is a remaining payment — calculate amount server-side
        if (bookingId) {
            if (typeof bookingId !== "string") {
                return NextResponse.json({ error: "Invalid bookingId" }, { status: 400 });
            }

            const bookingDoc = await db.collection("bookings").doc(bookingId).get();
            if (!bookingDoc.exists) {
                return NextResponse.json({ error: "Booking not found" }, { status: 404 });
            }

            const booking = bookingDoc.data() || {};

            // Verify ownership (case-insensitive email match for admin-added & legacy bookings)
            if (!booking.email || normalizeEmail(String(booking.email)) !== normalizeEmail(session.user.email)) {
                return NextResponse.json({ error: "Forbidden" }, { status: 403 });
            }

            if (booking.tripId !== tripId) {
                return NextResponse.json(
                    { error: "Booking does not match the specified trip" },
                    { status: 400 }
                );
            }

            if (booking.status === "rejected" || booking.status === "cancelled") {
                return NextResponse.json(
                    { error: "Payment is unavailable for cancelled or rejected bookings" },
                    { status: 400 }
                );
            }

            if (booking.paymentStatus !== "partial" && booking.paymentStatus !== "unpaid") {
                return NextResponse.json(
                    { error: "This booking is already fully paid" },
                    { status: 400 }
                );
            }

            orderAmount = (Number(booking.amount) || 0) - (Number(booking.amountPaid) || 0);
        } else {
            // New booking: check capacity and derive authoritative payable amount from Firestore
            const currentParticipants = Number(trip.currentParticipants) || 0;
            const maxParticipants = Number(trip.maxParticipants) || 0;

            if (maxParticipants > 0 && currentParticipants >= maxParticipants) {
                return NextResponse.json({ error: "Trip is fully booked" }, { status: 400 });
            }

            const pricing = computeServerTripPricing(
                trip,
                typeof transportMode === "string" ? transportMode : undefined
            );
            orderAmount =
                paymentType === "full" ? pricing.totalAmount : pricing.defaultPayable;
        }

        if (!Number.isFinite(orderAmount) || orderAmount < 1) {
            return NextResponse.json(
                { error: "Amount must be at least ₹1" },
                { status: 400 }
            );
        }

        // Create Razorpay order (amount must be in paise)
        const receiptPrefix = bookingId ? `remaining_${bookingId}` : `trip_${tripId}`;
        const order = await razorpay.orders.create({
            amount: Math.round(orderAmount * 100), // Convert to paise
            currency: "INR",
            receipt: `${receiptPrefix}_${Date.now()}`,
            notes: {
                tripId,
                userEmail: normalizeEmail(session.user.email),
                ...(bookingId && { bookingId, type: "remaining_payment" }),
                ...(transportMode && typeof transportMode === "string" && { transportMode }),
            },
        });

        return NextResponse.json({
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            keyId,
        });
    } catch (error) {
        console.error("Error creating Razorpay order:", error);
        return NextResponse.json(
            { error: "Failed to create payment order" },
            { status: 500 }
        );
    }
}
