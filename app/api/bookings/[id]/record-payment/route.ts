import { NextRequest, NextResponse } from "next/server";
import { db } from "@/config/firebase";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { auth } from "@clerk/nextjs/server";
import { FieldValue } from "firebase-admin/firestore";
import { dispatchBookingEmailAndLog } from "@/lib/booking-email-dispatch";

// POST /api/bookings/[id]/record-payment — Admin records cash/bank payment
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        // Admin auth check
        const { userId } = await auth();
        const session = await getServerSession(authOptions);
        if (!userId && !session) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id } = await params;
        const body = await request.json();
        const { amount, method, reference, note } = body;

        if (!amount || amount <= 0) {
            return NextResponse.json({ error: "Valid payment amount is required" }, { status: 400 });
        }

        if (!method || !["cash", "bank_transfer", "upi_direct"].includes(method)) {
            return NextResponse.json(
                { error: "Payment method must be: cash, bank_transfer, or upi_direct" },
                { status: 400 }
            );
        }

        const bookingRef = db.collection("bookings").doc(id);
        const paymentAmount = Number(amount);

        // Build payment history entry
        const paymentEntry = {
            amount: paymentAmount,
            method,
            date: new Date().toISOString(),
            recordedBy: "admin",
            ...(reference && { reference }),
            ...(note && { note }),
        };

        let booking: Record<string, any> | null = null;
        let newAmountPaid = 0;
        let totalAmount = 0;
        let isFullyPaid = false;
        let nextStatus = "";
        let assignedSeat: string | undefined;

        await db.runTransaction(async (t) => {
            const freshSnap = await t.get(bookingRef);
            if (!freshSnap.exists) {
                throw new Error("BOOKING_NOT_FOUND");
            }

            const fresh = freshSnap.data()!;
            booking = fresh;
            const currentAmountPaid = Number(fresh.amountPaid) || 0;
            totalAmount = Number(fresh.amount) || 0;
            newAmountPaid = currentAmountPaid + paymentAmount;
            isFullyPaid = totalAmount > 0 ? newAmountPaid >= totalAmount : newAmountPaid > 0;

            const updates: Record<string, any> = {
                amountPaid: newAmountPaid,
                paymentStatus: isFullyPaid ? "paid" : "partial",
                paymentHistory: FieldValue.arrayUnion(paymentEntry),
                updatedAt: new Date().toISOString(),
            };

            nextStatus = String(fresh.status || "");
            const existingSeat = typeof fresh.seatNumber === "string" ? fresh.seatNumber.trim() : "";
            assignedSeat = existingSeat || undefined;

            // Auto-confirm and auto-assign seat if fully paid
            if (isFullyPaid) {
                if (fresh.status !== "confirmed") {
                    updates.status = "confirmed";
                    nextStatus = "confirmed";
                }
                if (!existingSeat && fresh.tripId) {
                    const confirmedBookings = await t.get(
                        db.collection("bookings")
                            .where("tripId", "==", fresh.tripId)
                            .where("status", "==", "confirmed")
                    );
                    assignedSeat = String(confirmedBookings.size + 1);
                    updates.seatNumber = assignedSeat;
                }
            } else if (fresh.status === "admin_registered" || fresh.paymentStatus === "unpaid") {
                // If was unpaid/admin_registered, move to registrationConfirmed at minimum
                updates.status = "registrationConfirmed";
                nextStatus = "registrationConfirmed";
            }

            t.update(bookingRef, updates);
        });

        if (!booking) {
            return NextResponse.json({ error: "Booking not found" }, { status: 404 });
        }

        const bookingData = booking as Record<string, any>;

        // Send confirmation/registration email — awaited and logged to Firestore
        const tripDoc = await db.collection("trips").doc(bookingData.tripId).get();
        const tripData = tripDoc.data();

        const emailResult = await dispatchBookingEmailAndLog({
            bookingRef,
            bookingId: id,
            email: bookingData.email,
            fullName: bookingData.fullName,
            tripData,
            amount: totalAmount,
            amountPaid: newAmountPaid,
            status: isFullyPaid ? "confirmed" : "registrationConfirmed",
            seatNumber: assignedSeat,
            logPrefix: "[Record-Payment Email]",
        });

        return NextResponse.json({
            message: "Payment recorded successfully",
            emailSent: emailResult.ok,
            data: {
                id,
                amountPaid: newAmountPaid,
                remaining: Math.max(0, totalAmount - newAmountPaid),
                paymentStatus: isFullyPaid ? "paid" : "partial",
                status: nextStatus || bookingData.status,
                ...(assignedSeat && { seatNumber: assignedSeat }),
            },
        });
    } catch (error: unknown) {
        if (error instanceof Error && error.message === "BOOKING_NOT_FOUND") {
            return NextResponse.json({ error: "Booking not found" }, { status: 404 });
        }
        console.error("Error recording payment:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to record payment" },
            { status: 500 }
        );
    }
}
