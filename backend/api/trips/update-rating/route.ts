import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { requireAdmin } from "@/backend/lib/auth-guards";

// POST /api/trips/update-rating - Update trip rating when a review is approved
export async function POST(request: NextRequest) {
    try {
        const authResult = await requireAdmin();
        if (!authResult.ok) return authResult.response;

        const body = await request.json();
        const { tripId, newRating } = body;

        if (!tripId || typeof tripId !== "string" || typeof newRating !== "number" || !Number.isFinite(newRating)) {
            return NextResponse.json(
                { error: "Trip ID and rating are required" },
                { status: 400 }
            );
        }

        if (newRating < 1 || newRating > 5) {
            return NextResponse.json(
                { error: "Rating must be between 1 and 5" },
                { status: 400 }
            );
        }

        const tripRef = db.collection("trips").doc(tripId);
        const result = await db.runTransaction(async (t) => {
            const tripDoc = await t.get(tripRef);
            if (!tripDoc.exists) {
                return null;
            }

            const tripData = tripDoc.data() || {};
            const currentRating = Number(tripData.rating) || 0;
            const currentReviewCount = Number(tripData.reviewCount) || 0;

            const newReviewCount = currentReviewCount + 1;
            const updatedRating = Math.round((((currentRating * currentReviewCount) + newRating) / newReviewCount) * 10) / 10;

            t.update(tripRef, {
                rating: updatedRating,
                reviewCount: newReviewCount,
                updatedAt: new Date().toISOString(),
            });

            return { tripId, rating: updatedRating, reviewCount: newReviewCount };
        });

        if (!result) {
            return NextResponse.json(
                { error: "Trip not found" },
                { status: 404 }
            );
        }

        return NextResponse.json({
            message: "Trip rating updated successfully",
            data: result,
        });
    } catch (error) {
        console.error("Error updating trip rating:", error);
        return NextResponse.json(
            { error: "Failed to update trip rating" },
            { status: 500 }
        );
    }
}
