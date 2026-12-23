import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { getServerSession } from "next-auth";
import { authOptions } from "@/backend/lib/auth";
import { FieldValue } from "firebase-admin/firestore";
import {
    dispatchBookingEmailAndLog,
    type DispatchableBookingEmailStatus,
} from "@/backend/lib/booking-email-dispatch";
import { isCallerAdmin, requireAdmin, requireOwnerOrAdmin } from "@/backend/lib/auth-guards";

const ALLOWED_BOOKING_STATUSES = new Set([
    "pending",
    "registrationConfirmed",
    "admin_registered",
    "confirmed",
    "rejected",
    "cancelled",
]);

// GET /api/bookings/[id] - Get single booking details (Admin or booking owner)
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const isAdmin = await isCallerAdmin();
        if (!isAdmin) {
            const session = await getServerSession(authOptions);
            if (!session?.user?.email) {
                return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
            }
        }

        const { id } = await params;
        const bookingDoc = await db.collection("bookings").doc(id).get();

        if (!bookingDoc.exists) {
            return NextResponse.json({ error: "Booking not found" }, { status: 404 });
        }

        const data = bookingDoc.data();
        if (!isAdmin) {
            const ownerCheck = await requireOwnerOrAdmin(data?.email);
            if (!ownerCheck.ok) return ownerCheck.response;
        }

        return NextResponse.json({ id: bookingDoc.id, ...data });
    } catch (error) {
        console.error("Error fetching booking:", error);
        return NextResponse.json(
            { error: "Failed to fetch booking" },
            { status: 500 }
        );
    }
}

// PUT /api/bookings/[id] - Update booking status (Admin only)
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authResult = await requireAdmin();
        if (!authResult.ok) return authResult.response;

        const { id } = await params;
        const body = await request.json();
        const { status, seatNumber } = body;

        if (!status || typeof status !== "string" || !ALLOWED_BOOKING_STATUSES.has(status)) {
            return NextResponse.json({ error: "Valid booking status is required" }, { status: 400 });
        }

        const trimmedSeat = typeof seatNumber === "string" ? seatNumber.trim() : "";
        const bookingRef = db.collection("bookings").doc(id);

        const txResult = await db.runTransaction(async (t) => {
            const bookingDoc = await t.get(bookingRef);
            if (!bookingDoc.exists) {
                return null;
            }

            const bookingData = bookingDoc.data() || {};
            const oldStatus = String(bookingData.status || "");
            const tripId = typeof bookingData.tripId === "string" ? bookingData.tripId : "";

            if (tripId) {
                const tripRef = db.collection("trips").doc(tripId);
                const oldInactive = oldStatus === "rejected" || oldStatus === "cancelled";
                const newInactive = status === "rejected" || status === "cancelled";

                if (newInactive && !oldInactive) {
                    t.update(tripRef, {
                        currentParticipants: FieldValue.increment(-1),
                    });
                } else if (oldInactive && !newInactive) {
                    t.update(tripRef, {
                        currentParticipants: FieldValue.increment(1),
                    });
                }
            }

            const updates: Record<string, string> = {
                status,
                updatedAt: new Date().toISOString(),
            };
            if (trimmedSeat) {
                updates.seatNumber = trimmedSeat;
            }

            t.update(bookingRef, updates);
            return { bookingData, oldStatus, tripId, updates };
        });

        if (!txResult) {
            return NextResponse.json({ error: "Booking not found" }, { status: 404 });
        }

        const { bookingData, oldStatus, tripId, updates } = txResult;

        const validEmailStatuses = new Set<DispatchableBookingEmailStatus>([
            "confirmed",
            "registrationConfirmed",
            "admin_registered",
            "rejected",
            "pending",
        ]);
        const statusChanged = status !== oldStatus;
        const seatChangedOnConfirmed =
            status === "confirmed" &&
            Boolean(trimmedSeat) &&
            trimmedSeat !== String(bookingData.seatNumber || "").trim();

        let emailSent: boolean | undefined;
        if (
            (statusChanged || seatChangedOnConfirmed) &&
            validEmailStatuses.has(status as DispatchableBookingEmailStatus)
        ) {
            const tripDoc = tripId ? await db.collection("trips").doc(tripId).get() : null;
            const tripData = tripDoc?.exists ? tripDoc.data() : undefined;
            const effectiveSeat = trimmedSeat || (bookingData.seatNumber ? String(bookingData.seatNumber) : undefined);

            const emailResult = await dispatchBookingEmailAndLog({
                bookingRef,
                bookingId: id,
                email: bookingData.email,
                fullName: bookingData.fullName,
                tripData,
                amount: Number(bookingData.amount) || Number(tripData?.price) || 0,
                amountPaid: Number(bookingData.amountPaid) || 0,
                status: status as DispatchableBookingEmailStatus,
                seatNumber: effectiveSeat,
                logPrefix: "[Status Update Email]",
            });
            emailSent = emailResult.ok;
        }

        return NextResponse.json({
            message: "Booking updated successfully",
            ...(emailSent !== undefined && { emailSent }),
            data: { id, ...updates },
        });
    } catch (error) {
        console.error("Error updating booking:", error);
        return NextResponse.json(
            { error: "Failed to update booking" },
            { status: 500 }
        );
    }
}

// DELETE /api/bookings/[id] - Delete a booking (Admin only)
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authResult = await requireAdmin();
        if (!authResult.ok) return authResult.response;

        const { id } = await params;
        const bookingRef = db.collection("bookings").doc(id);

        const deleted = await db.runTransaction(async (t) => {
            const bookingDoc = await t.get(bookingRef);
            if (!bookingDoc.exists) {
                return false;
            }

            const bookingData = bookingDoc.data() || {};
            const tripId = typeof bookingData.tripId === "string" ? bookingData.tripId : "";
            const status = String(bookingData.status || "");
            const alreadyInactive = status === "rejected" || status === "cancelled";

            if (tripId && !alreadyInactive) {
                t.update(db.collection("trips").doc(tripId), {
                    currentParticipants: FieldValue.increment(-1),
                });
            }

            t.delete(bookingRef);
            return true;
        });

        if (!deleted) {
            return NextResponse.json({ error: "Booking not found" }, { status: 404 });
        }

        return NextResponse.json({ message: "Booking deleted successfully" });
    } catch (error) {
        console.error("Error deleting booking:", error);
        return NextResponse.json(
            { error: "Failed to delete booking" },
            { status: 500 }
        );
    }
}
