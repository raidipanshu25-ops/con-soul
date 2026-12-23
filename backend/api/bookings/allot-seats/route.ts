import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { sendTrainTicketEmail } from "@/backend/lib/email";
import { requireAdmin } from "@/backend/lib/auth-guards";

interface SeatAllotment {
    bookingId: string;
    seatNumber: string;
    name: string;
    age: number;
}

// POST /api/bookings/allot-seats — Allot seats from parsed ticket and send emails
export async function POST(request: NextRequest) {
    try {
        const authResult = await requireAdmin();
        if (!authResult.ok) return authResult.response;

        const body = await request.json();
        const { tripId, allotments } = body as {
            tripId: string;
            allotments: SeatAllotment[];
        };

        if (!tripId || typeof tripId !== "string" || !Array.isArray(allotments) || allotments.length === 0) {
            return NextResponse.json(
                { error: "tripId and allotments array are required" },
                { status: 400 }
            );
        }

        // Fetch trip details for email
        const tripDoc = await db.collection("trips").doc(tripId).get();
        if (!tripDoc.exists) {
            return NextResponse.json({ error: "Trip not found" }, { status: 404 });
        }
        const trip = tripDoc.data()!;
        const tripName = trip.title || "Trip";
        const tripDestination = trip.destination || "";

        const results: { bookingId: string; status: string; error?: string }[] = [];

        // Process each allotment
        for (const allotment of allotments) {
            const bookingId = typeof allotment?.bookingId === "string" ? allotment.bookingId.trim() : "";
            const seatNumber = typeof allotment?.seatNumber === "string" ? allotment.seatNumber.trim() : "";
            const passengerName = typeof allotment?.name === "string" ? allotment.name.trim() : "";
            const passengerAge = Number(allotment?.age) || 0;

            if (!bookingId || !seatNumber || !passengerName) {
                results.push({
                    bookingId: bookingId || "unknown",
                    status: "error",
                    error: "bookingId, seatNumber, and name are required",
                });
                continue;
            }

            try {
                const bookingRef = db.collection("bookings").doc(bookingId);
                const bookingDoc = await bookingRef.get();

                if (!bookingDoc.exists) {
                    results.push({
                        bookingId,
                        status: "error",
                        error: "Booking not found",
                    });
                    continue;
                }

                const booking = bookingDoc.data()!;
                if (booking.tripId !== tripId) {
                    results.push({
                        bookingId,
                        status: "error",
                        error: "Booking does not belong to this trip",
                    });
                    continue;
                }

                // Update seat number and confirm
                await bookingRef.update({
                    seatNumber,
                    status: "confirmed",
                    updatedAt: new Date().toISOString(),
                });

                const emailNow = new Date().toISOString();
                // Send train ticket email
                try {
                    const mailRes = await sendTrainTicketEmail({
                        email: booking.email,
                        tripName,
                        tripDestination,
                        passengerName,
                        passengerAge,
                        seatNumber,
                        bookingId,
                    });
                    await bookingRef
                        .update({
                            ticketEmailSentAt: emailNow,
                            lastEmailType: "train_ticket",
                            lastEmailProvider: mailRes.provider,
                            lastEmailAttemptAt: emailNow,
                            lastEmailError: null,
                        })
                        .catch(() => undefined);
                } catch (mailErr) {
                    const errMsg = mailErr instanceof Error ? mailErr.message : "Failed to send ticket email";
                    await bookingRef
                        .update({
                            lastEmailType: "train_ticket",
                            lastEmailAttemptAt: emailNow,
                            lastEmailError: errMsg,
                        })
                        .catch(() => undefined);
                    throw mailErr;
                }

                results.push({ bookingId, status: "success" });
            } catch (err: unknown) {
                results.push({
                    bookingId,
                    status: "error",
                    error: err instanceof Error ? err.message : "Unknown error",
                });
            }
        }

        const successCount = results.filter((r) => r.status === "success").length;
        const errorCount = results.filter((r) => r.status === "error").length;

        return NextResponse.json({
            message: `${successCount} seats allotted, ${errorCount} errors`,
            results,
        });
    } catch (error: unknown) {
        console.error("Error allotting seats:", error);
        return NextResponse.json(
            { error: "Failed to allot seats" },
            { status: 500 }
        );
    }
}
