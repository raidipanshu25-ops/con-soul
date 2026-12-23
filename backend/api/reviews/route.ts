import { z } from "zod";
import { db } from "@/backend/config/firebase"; // Use your admin SDK config
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/backend/lib/auth";
import { isCallerAdmin, isSafeHttpsUrl, requireAdmin } from "@/backend/lib/auth-guards";
import { normalizeEmail } from "@/backend/lib/user-lookup";

const reviewSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120).optional(),
  email: z.string().email("Invalid email address").optional(),
  phone: z.string().trim().max(25).optional(),
  rating: z.number().min(1).max(5, "Rating must be between 1 and 5"),
  comment: z.string().trim().min(5, "Comment must be at least 5 characters").max(2000),
  enquiryId: z.string().optional(),
  tripId: z.string().optional(),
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

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const tripId = searchParams.get("tripId");

    // Verify true admin role (never treat a normal NextAuth customer as admin)
    const isAdmin = await isCallerAdmin();

    let query: FirebaseFirestore.Query = db.collection("reviews");

    if (tripId) {
      // Resolve slug/alias -> canonical trip document ID so reviews always match
      const resolvedIds = new Set<string>([tripId]);
      const docSnap = await db.collection("trips").doc(tripId).get();
      if (!docSnap.exists) {
        const slugSnap = await db.collection("trips").where("slug", "==", tripId).limit(1).get();
        if (!slugSnap.empty) {
          resolvedIds.add(slugSnap.docs[0].id);
        } else {
          const aliasSnap = await db.collection("trips").where("aliases", "array-contains", tripId).limit(1).get();
          if (!aliasSnap.empty) {
            resolvedIds.add(aliasSnap.docs[0].id);
          }
        }
      } else {
        const slugVal = docSnap.data()?.slug;
        if (slugVal) resolvedIds.add(slugVal);
      }

      const idList = Array.from(resolvedIds);
      query = idList.length > 1
        ? query.where("tripId", "in", idList)
        : query.where("tripId", "==", tripId);
    }

    if (!isAdmin) {
      query = query.where("status", "==", "approved");
    }

    const snapshot = await query.get();
    const data = snapshot.docs.map((doc) => {
      const docData = doc.data();
      const resolvedName = docData.userName || docData.name || "Anonymous";

      if (isAdmin) {
        return {
          id: doc.id,
          ...docData,
          userName: resolvedName,
        };
      }

      return {
        id: doc.id,
        tripId: docData.tripId,
        userName: resolvedName,
        userImage: docData.userImage || null,
        rating: docData.rating,
        comment: docData.comment,
        images: docData.images || [],
        vibeTags: docData.vibeTags || [],
        squadChemistry: docData.squadChemistry,
        consoulHost: docData.consoulHost,
        tripVibe: docData.tripVibe,
        certifiedHighlight: docData.certifiedHighlight,
        personalityBadge: docData.personalityBadge,
        fomoScore: docData.fomoScore,
        honestTake: docData.honestTake,
        likes: docData.likes || 0,
        status: docData.status,
        createdAt: docData.createdAt,
        type: docData.type,
      };
    });
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("Error fetching reviews:", error);
    return NextResponse.json(
      { message: "Failed to fetch reviews" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const body = await request.json();
    const data = reviewSchema.parse(body);

    // 1. Authenticated Trip Review
    if (session && session.user?.email && data.tripId) {
      const normalizedEmail = normalizeEmail(session.user.email);
      const bookingsSnapshot = await db.collection("bookings")
        .where("email", "==", normalizedEmail)
        .where("tripId", "==", data.tripId)
        .where("status", "in", ["confirmed", "registrationConfirmed"])
        .limit(1)
        .get();

      if (bookingsSnapshot.empty) {
        return NextResponse.json(
          { message: "You can only review trips you have confirmed bookings for." },
          { status: 403 }
        );
      }

      await db.collection("reviews").add({
        tripId: data.tripId,
        email: normalizedEmail,
        userName: session.user.name || data.name || "Anonymous",
        userImage: session.user.image || null,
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
        type: "trip_review",
      });

      return NextResponse.json(
        { message: "Review submitted successfully and is pending approval." },
        { status: 200 }
      );
    } else if (data.tripId) {
      // 2. Trip Review (Guest/Past Trip)
      if (!data.name || !data.email) {
        return NextResponse.json(
          { message: "Name and email are required for guest reviews." },
          { status: 400 }
        );
      }

      let tripSnapshot = await db.collection("trips").doc(data.tripId).get();
      if (!tripSnapshot.exists) {
        const slugSnap = await db.collection("trips").where("slug", "==", data.tripId).limit(1).get();
        if (!slugSnap.empty) {
          tripSnapshot = slugSnap.docs[0];
        }
      }

      if (!tripSnapshot.exists) {
        return NextResponse.json(
          { message: "Trip not found" },
          { status: 404 }
        );
      }

      const tripData = tripSnapshot.data();
      if (tripData?.status !== "completed" && tripData?.completed !== true) {
        return NextResponse.json(
          { message: "Trip is not completed yet" },
          { status: 400 }
        );
      }

      await db.collection("reviews").add({
        tripId: tripSnapshot.id,
        name: data.name,
        userName: data.name,
        email: normalizeEmail(data.email),
        phone: data.phone || null,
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
        type: "trip_review",
      });

      return NextResponse.json(
        { message: "Review submitted successfully" },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { message: "Invalid request. Provide tripId (for auth users) or enquiryId." },
      { status: 400 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { message: "Invalid review fields", details: error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    console.error("Error submitting review:", error);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const authResult = await requireAdmin();
    if (!authResult.ok) return authResult.response;

    const { id } = await request.json();
    if (!id || typeof id !== "string") {
      return NextResponse.json(
        { error: "Review ID is required" },
        { status: 400 }
      );
    }

    await db.collection("reviews").doc(id).delete();

    return NextResponse.json(
      { message: "Review deleted successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error deleting review:", error);
    return NextResponse.json(
      { error: "Failed to delete review" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const authResult = await requireAdmin();
    if (!authResult.ok) return authResult.response;

    const { id, status } = await request.json();
    if (!id || typeof id !== "string" || !["pending", "approved", "rejected"].includes(status)) {
      return NextResponse.json(
        { error: "Invalid id or status" },
        { status: 400 }
      );
    }
    const reviewRef = db.collection("reviews").doc(id);
    const reviewDoc = await reviewRef.get();
    if (!reviewDoc.exists) {
      return NextResponse.json(
        { error: "Review not found" },
        { status: 404 }
      );
    }

    await reviewRef.update({ status });
    return NextResponse.json(
      { message: "Review status updated" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error updating review:", error);
    return NextResponse.json(
      { error: "Failed to update review" },
      { status: 500 }
    );
  }
}
