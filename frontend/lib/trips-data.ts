import { db } from "@/backend/config/firebase";
import { normalizeTripForView, TripRecord } from "@/frontend/lib/trip-normalize";

function serializeDoc(doc: FirebaseFirestore.DocumentSnapshot): any {
  const data = doc.data() || {};
  const sanitized: Record<string, any> = { id: doc.id };
  for (const [key, value] of Object.entries(data)) {
    if (value && typeof (value as any).toDate === "function") {
      sanitized[key] = (value as any).toDate().toISOString();
    } else {
      sanitized[key] = value;
    }
  }
  return JSON.parse(JSON.stringify(sanitized));
}

export async function findTripDocByIdOrSlug(idOrSlug: string) {
  let tripDoc = await db.collection("trips").doc(idOrSlug).get();
  if (!tripDoc.exists) {
    const slugQuery = await db
      .collection("trips")
      .where("slug", "==", idOrSlug)
      .limit(1)
      .get();
    if (!slugQuery.empty) {
      tripDoc = slugQuery.docs[0];
    }
  }
  if (!tripDoc.exists) {
    const aliasQuery = await db
      .collection("trips")
      .where("aliases", "array-contains", idOrSlug)
      .limit(1)
      .get();
    if (!aliasQuery.empty) {
      tripDoc = aliasQuery.docs[0];
    }
  }
  return tripDoc;
}

export async function getPublishedTrips(limitCount = 50): Promise<TripRecord[]> {
  try {
    const snapshot = await db
      .collection("trips")
      .where("status", "==", "published")
      .orderBy("createdAt", "desc")
      .limit(limitCount)
      .get();

    return snapshot.docs.map((doc) => {
      const serialized = serializeDoc(doc);
      return normalizeTripForView(serialized);
    });
  } catch (error) {
    console.error("Failed to fetch published trips:", error);
    return [];
  }
}

export async function getTripPageData(idOrSlug: string) {
  try {
    const tripDoc = await findTripDocByIdOrSlug(idOrSlug);
    if (!tripDoc.exists) {
      return { trip: null, relatedTrips: [] as TripRecord[], reviews: [] as any[] };
    }

    const trip = normalizeTripForView(serializeDoc(tripDoc));
    const resolvedTripId = trip.id;

    const [relatedSnap, reviewsSnap] = await Promise.all([
      db
        .collection("trips")
        .where("status", "==", "published")
        .orderBy("createdAt", "desc")
        .limit(10)
        .get(),
      db
        .collection("reviews")
        .where("tripId", "==", resolvedTripId)
        .get(),
    ]);

    const relatedTrips = relatedSnap.docs
      .map((d) => normalizeTripForView(serializeDoc(d)))
      .filter((t) => t.id !== resolvedTripId && t.slug !== idOrSlug)
      .slice(0, 3);

    const reviews = reviewsSnap.docs
      .map((d) => serializeDoc(d))
      .filter((r) => r.status === "approved")
      .map((r) => ({
        id: r.id,
        userName: r.userName || r.name || "Verified Traveler",
        rating: Number(r.rating || 5),
        comment: r.comment || "",
        certifiedHighlight: r.certifiedHighlight,
        status: r.status,
        createdAt: r.createdAt,
      }));

    return { trip, relatedTrips, reviews };
  } catch (error) {
    console.error("Error loading trip page data:", error);
    return { trip: null, relatedTrips: [] as TripRecord[], reviews: [] as any[] };
  }
}
