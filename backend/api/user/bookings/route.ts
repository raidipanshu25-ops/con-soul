import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { getServerSession } from "next-auth";
import { authOptions } from "@/backend/lib/auth";
import { normalizeEmail } from "@/backend/lib/user-lookup";

// GET /api/user/bookings - Get user's bookings
export async function GET(request: NextRequest) {
    try {
        // Check NextAuth authentication
        const session = await getServerSession(authOptions);

        if (!session || !session.user?.email) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }

        const { searchParams } = new URL(request.url);
        const type = searchParams.get("type"); // 'upcoming' or 'past'
        const tripId = searchParams.get("tripId"); // Filter by specific trip
        const status = searchParams.get("status"); // Filter by booking status
        const checkOnly = searchParams.get("checkOnly") === "true"; // Return minimal data

        const rawEmail = session.user.email.trim();
        const normalizedEmail = normalizeEmail(rawEmail);

        // Query without Firestore composite index requirement, matching normalized + legacy email casing
        const normalizedSnap = await db.collection("bookings")
            .where("email", "==", normalizedEmail)
            .get();

        const bookingsMap = new Map<string, any>();
        normalizedSnap.docs.forEach((doc) => {
            bookingsMap.set(doc.id, { id: doc.id, ...doc.data() });
        });

        if (rawEmail !== normalizedEmail) {
            const legacySnap = await db.collection("bookings")
                .where("email", "==", rawEmail)
                .get();
            legacySnap.docs.forEach((doc) => {
                if (!bookingsMap.has(doc.id)) {
                    bookingsMap.set(doc.id, { id: doc.id, ...doc.data() });
                }
            });
        }

        let bookings = Array.from(bookingsMap.values());

        if (tripId) {
            bookings = bookings.filter((b) => b.tripId === tripId);
        }
        if (status) {
            bookings = bookings.filter((b) => b.status === status);
        }

        // Sort newest first in memory (avoids Firestore FAILED_PRECONDITION index errors)
        bookings.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));

        // If checking only for existence (lightweight response)
        if (checkOnly) {
            if (bookings.length === 0) {
                return NextResponse.json({
                    exists: false,
                    booking: null
                });
            }

            return NextResponse.json({
                exists: true,
                booking: {
                    id: bookings[0].id,
                    status: bookings[0].status,
                    tripId: bookings[0].tripId,
                    createdAt: bookings[0].createdAt,
                    paymentStatus: bookings[0].paymentStatus,
                    amountPaid: bookings[0].amountPaid,
                }
            });
        }

        // Full response with trip details
        if (bookings.length === 0) {
            return NextResponse.json({
                data: [],
                type: type || 'all',
                count: 0
            });
        }

        // Fetch trip details for each booking in a single batch round-trip
        const tripIds = [...new Set(bookings.map((b) => b.tripId).filter(Boolean))] as string[];
        const tripsSnapshots =
            tripIds.length > 0
                ? await db.getAll(...tripIds.map((id) => db.collection("trips").doc(id)))
                : [];

        const tripsMap = new Map();
        tripsSnapshots.forEach((doc) => {
            if (doc.exists) {
                tripsMap.set(doc.id, { id: doc.id, ...doc.data() });
            }
        });

        let enrichedBookings = bookings
            .map((booking) => {
                const trip = tripsMap.get(booking.tripId);
                return {
                    ...booking,
                    trip: trip || null,
                };
            })
            .filter((booking) => booking.trip !== null);

        const pastTripStatuses = new Set(["completed", "cancelled", "archived"]);
        if (!tripId) {
            if (type === "upcoming") {
                enrichedBookings = enrichedBookings.filter(
                    (booking) =>
                        !pastTripStatuses.has(booking.trip.status) &&
                        booking.trip.completed !== true
                );
            } else if (type === "past") {
                enrichedBookings = enrichedBookings.filter(
                    (booking) =>
                        pastTripStatuses.has(booking.trip.status) ||
                        booking.trip.completed === true
                );
            }
        }

        return NextResponse.json({
            data: enrichedBookings,
            type: type || "all",
            count: enrichedBookings.length,
        });
    } catch (error) {
        console.error("Error fetching user bookings:", error);
        return NextResponse.json(
            { error: "Failed to fetch bookings" },
            { status: 500 }
        );
    }
}
