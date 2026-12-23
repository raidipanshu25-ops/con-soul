import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { requireAdmin } from "@/backend/lib/auth-guards";

// GET /api/trips/[id]/bookings - Get all bookings for a trip (Admin only)
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authResult = await requireAdmin();
        if (!authResult.ok) return authResult.response;

        const { id } = await params;

        const bookingsRef = db.collection("bookings");
        const snapshot = await bookingsRef.where("tripId", "==", id).limit(500).get();

        const bookings = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        return NextResponse.json(bookings);
    } catch (error) {
        console.error("Error fetching bookings:", error);
        return NextResponse.json(
            { error: "Failed to fetch bookings" },
            { status: 500 }
        );
    }
}
