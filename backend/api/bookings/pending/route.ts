import { NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { requireAdmin } from "@/backend/lib/auth-guards";

// GET /api/bookings/pending - Get all pending bookings (Admin only)
export async function GET() {
    try {
        const authResult = await requireAdmin();
        if (!authResult.ok) return authResult.response;

        const bookingsRef = db.collection("bookings");
        const snapshot = await bookingsRef
            .where("status", "in", ["pending", "registrationConfirmed", "admin_registered"])
            .orderBy("createdAt", "desc")
            .limit(200)
            .get();

        const bookings = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
        }));

        // Fetch unique trip details in a single batch round-trip
        const tripIds = [...new Set(bookings.map((b: any) => b.tripId).filter(Boolean))] as string[];
        const tripsMap = new Map<string, FirebaseFirestore.DocumentData>();

        if (tripIds.length > 0) {
            const tripSnaps = await db.getAll(...tripIds.map((id) => db.collection("trips").doc(id)));
            tripSnaps.forEach((doc) => {
                if (doc.exists) {
                    tripsMap.set(doc.id, doc.data()!);
                }
            });
        }

        const enrichedBookings = bookings.map((booking: any) => ({
            ...booking,
            tripTitle: tripsMap.get(booking.tripId)?.title || "Unknown Trip",
        }));

        return NextResponse.json(enrichedBookings);
    } catch (error) {
        console.error("Error fetching pending bookings:", error);
        return NextResponse.json(
            { error: "Failed to fetch pending bookings" },
            { status: 500 }
        );
    }
}
