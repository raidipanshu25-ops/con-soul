import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { requireAdmin } from "@/backend/lib/auth-guards";

// GET /api/dashboard/trips - Get trips for dashboard (Admin only)
export async function GET(request: NextRequest) {
    try {
        const authResult = await requireAdmin();
        if (!authResult.ok) return authResult.response;

        const { searchParams } = new URL(request.url);
        const category = searchParams.get("category");
        const status = searchParams.get("status");

        // Build Firestore query
        let query: FirebaseFirestore.Query = db.collection("trips");

        if (category && category !== "all") {
            query = query.where("category", "==", category);
        }
        if (status && status !== "all") {
            query = query.where("status", "==", status);
        }

        const snapshot = await query.orderBy("createdAt", "desc").limit(200).get();

        // Map documents to array
        const trips = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
        }));

        return NextResponse.json({
            data: trips,
            total: trips.length,
        });
    } catch (error) {
        console.error("Error fetching dashboard trips:", error);
        return NextResponse.json(
            { error: "Failed to fetch trips" },
            { status: 500 }
        );
    }
}
