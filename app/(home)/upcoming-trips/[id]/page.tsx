import { notFound } from "next/navigation";
import TripDetailClient from "@/frontend/components/trips/TripDetailClient";
import { getTripPageData } from "@/frontend/lib/trips-data";

export const dynamic = "force-dynamic";

export default async function UpcomingTripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { trip, relatedTrips, reviews } = await getTripPageData(id);

  if (!trip) {
    notFound();
  }

  return (
    <TripDetailClient
      initialTrip={trip}
      initialRelatedTrips={relatedTrips}
      initialReviews={reviews}
    />
  );
}
