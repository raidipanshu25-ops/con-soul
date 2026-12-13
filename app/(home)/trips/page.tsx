import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import BottomTabBar from "@/components/layout/BottomTabBar";
import { UpcomingTripsCatalog } from "@/components/trips/UpcomingTripsCatalog";
import { getPublishedTrips } from "@/lib/trips-data";

export const dynamic = "force-dynamic";

export default async function TripsPage() {
  const trips = await getPublishedTrips(50);

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] font-sans">
      <Header />
      <UpcomingTripsCatalog
        initialTrips={trips}
        badgeText="Upcoming Expeditions • 85% Solo Travelers"
        headingWord1="Curated"
        headingAccent="expeditions"
        subtitle="Curated pan-India youth group expeditions verified via university & institute ID cards — safe for female travelers and built to exchange culture, thoughts, ideas & careers."
      />
      <Footer />
      <BottomTabBar />
    </div>
  );
}
