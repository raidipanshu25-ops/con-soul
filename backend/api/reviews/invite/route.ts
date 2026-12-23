import { z } from "zod";
import { db } from "@/backend/config/firebase";
import { NextRequest, NextResponse } from "next/server";
import { isSafeHttpsUrl } from "@/backend/lib/auth-guards";
import { normalizeEmail } from "@/backend/lib/user-lookup";

const inviteReviewSchema = z.object({
  tripId: z.string().min(1, "Trip ID is required"),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  email: z.string().email("Invalid email address"),
  phone: z.string().trim().min(10, "Phone must be at least 10 digits").max(25),
  rating: z.number().min(1).max(5),
  comment: z.string().trim().min(5, "Comment must be at least 5 characters").max(2000),
  images: z
    .array(z.string().trim().refine((u) => isSafeHttpsUrl(u), "Image URLs must use https://"))
    .max(10)
    .optional(),
  vibeTags: z.array(z.string().max(60)).max(15).optional(),
  squadChemistry: z.number().min(0).max(5).optional(),
  consoulHost: z.number().min(0).max(5).optional(),
  tripVibe: z.number().min(0).max(5).optional(),
  certifiedHighlight: z.string().max(100).optional(),
  personalityBadge: z.string().max(80).optional(),
  fomoScore: z.string().max(40).optional(),
  honestTake: z.string().max(120).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const data = inviteReviewSchema.parse(body);
    const normalizedEmail = normalizeEmail(data.email);

    // 1. Verify trip exists (supports ID or slug)
    let tripSnapshot = await db.collection("trips").doc(data.tripId).get();
    if (!tripSnapshot.exists) {
      const slugSnap = await db.collection("trips").where("slug", "==", data.tripId).limit(1).get();
      if (!slugSnap.empty) {
        tripSnapshot = slugSnap.docs[0];
      }
    }
    if (!tripSnapshot.exists) {
      return NextResponse.json(
        { message: "Trip not found. The invite link may be invalid." },
        { status: 404 }
      );
    }

    const canonicalTripId = tripSnapshot.id;

    // 2. Prevent duplicate reviews (same normalized email + same trip)
    const existingReview = await db.collection("reviews")
      .where("email", "==", normalizedEmail)
      .where("tripId", "==", canonicalTripId)
      .limit(1)
      .get();

    if (!existingReview.empty) {
      return NextResponse.json(
        { message: "You have already submitted a review for this trip." },
        { status: 400 }
      );
    }

    // 3. Save review as pending
    await db.collection("reviews").add({
      tripId: canonicalTripId,
      name: data.name,
      userName: data.name,
      email: normalizedEmail,
      phone: data.phone,
      rating: data.rating,
      comment: data.comment,
      images: data.images || [],
      vibeTags: data.vibeTags || [],
      squadChemistry: data.squadChemistry,
      consoulHost: data.consoulHost,
      tripVibe: data.tripVibe,
      certifiedHighlight: data.certifiedHighlight,
      personalityBadge: data.personalityBadge,
      fomoScore: data.fomoScore,
      honestTake: data.honestTake,
      likes: 0,
      status: "pending",
      createdAt: new Date().toISOString(),
      type: "invite_review",
    });

    return NextResponse.json(
      { message: "Review submitted successfully and is pending approval." },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { message: "Invalid review fields", details: error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    console.error("Error submitting invite review:", error);
    return NextResponse.json(
      { message: "Failed to submit review." },
      { status: 500 }
    );
  }
}
