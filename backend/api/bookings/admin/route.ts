import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { FieldValue } from "firebase-admin/firestore";
import { dispatchBookingEmailAndLog } from "@/backend/lib/booking-email-dispatch";
import { normalizeEmail } from "@/backend/lib/user-lookup";
import { isSafeHttpsUrl, requireAdmin } from "@/backend/lib/auth-guards";
import { computeServerTripPricing } from "@/backend/lib/razorpay";

// POST /api/bookings/admin — Admin creates a booking without Razorpay
export async function POST(request: NextRequest) {
    try {
        const authResult = await requireAdmin();
        if (!authResult.ok) return authResult.response;

        const body = await request.json();
        const {
            tripId,
            fullName,
            email,
            mobileNo,
            aadhaarNo,
            aadhaarImage,
            transportMode,
            amountPaid = 0,
            paymentMethod,
            seatNumber,
            reference,
            note,
        } = body;

        const trimmedName = String(fullName || "").trim();
        const normalizedEmail = normalizeEmail(String(email || ""));
        const trimmedMobile = String(mobileNo || "").trim();
        const rawPaid = Number(amountPaid);
        if (!Number.isFinite(rawPaid) || rawPaid < 0) {
            return NextResponse.json(
                { error: "amountPaid must be a valid non-negative number" },
                { status: 400 }
            );
        }
        const paidAmount = rawPaid;
        const manualSeat = typeof seatNumber === "string" ? seatNumber.trim() : "";
        const safeAadhaarImage =
            typeof aadhaarImage === "string" && aadhaarImage.trim()
                ? isSafeHttpsUrl(aadhaarImage.trim())
                    ? aadhaarImage.trim()
                    : ""
                : "";

        // Validate required fields
        if (!tripId || typeof tripId !== "string" || !trimmedName || !normalizedEmail || !trimmedMobile) {
            return NextResponse.json(
                { error: "tripId, fullName, email, and mobileNo are required" },
                { status: 400 }
            );
        }

        const tripRef = db.collection("trips").doc(tripId);
        let tripData: Record<string, any> | undefined;
        let bookingData: Record<string, unknown> = {};
        let totalAmount = 0;
        let paymentStatus = "unpaid";
        let bookingStatus = "admin_registered";

        // Create booking and increment participants in a single atomic transaction
        const bookingId = await db.runTransaction(async (transaction) => {
            const freshTrip = await transaction.get(tripRef);
            if (!freshTrip.exists) {
                throw new Error("TRIP_NOT_FOUND");
            }

            const trip = freshTrip.data() || {};
            tripData = trip;
            const maxParticipants = Number(trip.maxParticipants) || 0;
            const freshCurrent = Number(trip.currentParticipants) || 0;

            if (maxParticipants > 0 && freshCurrent >= maxParticipants) {
                throw new Error("TRIP_FULL");
            }

            const pricing = computeServerTripPricing(
                trip,
                typeof transportMode === "string" ? transportMode : undefined
            );
            totalAmount = pricing.totalAmount;

            const isFullyPaid = totalAmount > 0 && paidAmount >= totalAmount;
            const hasPayment = paidAmount > 0;

            if (isFullyPaid) {
                paymentStatus = "paid";
                bookingStatus = "confirmed";
            } else if (hasPayment) {
                paymentStatus = "partial";
                bookingStatus = "registrationConfirmed";
            } else {
                paymentStatus = "unpaid";
                bookingStatus = manualSeat ? "confirmed" : "admin_registered";
            }

            const now = new Date().toISOString();
            const paymentHistory: Record<string, unknown>[] = [];
            if (hasPayment) {
                paymentHistory.push({
                    amount: paidAmount,
                    method:
                        typeof paymentMethod === "string" &&
                        ["cash", "bank_transfer", "upi_direct"].includes(paymentMethod)
                            ? paymentMethod
                            : "cash",
                    date: now,
                    recordedBy: "admin",
                    ...(reference && { reference: String(reference).slice(0, 200) }),
                    ...(note && { note: String(note).slice(0, 1000) }),
                });
            }

            bookingData = {
                tripId,
                fullName: trimmedName,
                email: normalizedEmail,
                mobileNo: trimmedMobile,
                aadhaarNo: String(aadhaarNo || "").trim(),
                aadhaarImage: safeAadhaarImage,
                transportMode: typeof transportMode === "string" ? transportMode : "",
                amount: totalAmount,
                amountPaid: paidAmount,
                paymentStatus,
                status: bookingStatus,
                paymentHistory,
                createdBy: "admin",
                adminNote: typeof note === "string" ? note.slice(0, 1000) : "",
                createdAt: now,
                updatedAt: now,
            };

            if (manualSeat) {
                bookingData.seatNumber = manualSeat;
            } else if (paymentStatus === "paid") {
                const confirmedBookings = await transaction.get(
                    db.collection("bookings")
                        .where("tripId", "==", tripId)
                        .where("status", "==", "confirmed")
                );
                bookingData.seatNumber = String(confirmedBookings.size + 1);
            }

            const newBookingRef = db.collection("bookings").doc();
            transaction.set(newBookingRef, bookingData);
            transaction.update(tripRef, {
                currentParticipants: FieldValue.increment(1),
            });

            return newBookingRef.id;
        });

        // Send booking email matching actual status (confirmed / registrationConfirmed / admin_registered)
        const bookingRef = db.collection("bookings").doc(bookingId);
        const emailResult = await dispatchBookingEmailAndLog({
            bookingRef,
            bookingId,
            email: normalizedEmail,
            fullName: trimmedName,
            tripData,
            amount: totalAmount,
            amountPaid: paidAmount,
            status: bookingStatus as "confirmed" | "registrationConfirmed" | "admin_registered",
            seatNumber: bookingData.seatNumber as string | undefined,
            note: typeof note === "string" && note.trim() ? note.trim() : undefined,
            logPrefix: "[Admin Booking Email]",
        });

        return NextResponse.json({
            message: "Booking created successfully",
            emailSent: emailResult.ok,
            data: {
                id: bookingId,
                ...bookingData,
            },
        }, { status: 201 });
    } catch (error: unknown) {
        if (error instanceof Error && error.message === "TRIP_NOT_FOUND") {
            return NextResponse.json({ error: "Trip not found" }, { status: 404 });
        }
        if (error instanceof Error && error.message === "TRIP_FULL") {
            return NextResponse.json(
                { error: "Trip is full. No more spots available." },
                { status: 400 }
            );
        }
        console.error("Error creating admin booking:", error);
        return NextResponse.json(
            { error: "Failed to create booking" },
            { status: 500 }
        );
    }
}
