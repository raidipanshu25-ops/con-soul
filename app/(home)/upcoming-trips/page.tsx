import Header from "@/frontend/components/layout/Header";
import Footer from "@/frontend/components/layout/Footer";
import BottomTabBar from "@/frontend/components/layout/BottomTabBar";
import { UpcomingTripsCatalog } from "@/frontend/components/trips/UpcomingTripsCatalog";
import { JsonLd } from "@/frontend/components/seo/JsonLd";
import { getPublishedTrips } from "@/frontend/lib/trips-data";
import { SITE_NAME, SITE_URL, canonicalUrl } from "@/frontend/lib/seo";

// Force dynamic SSR so newly published trips appear immediately for Googlebot & visitors
export const dynamic = "force-dynamic";

export default async function UpcomingTripsPage() {
  const trips = await getPublishedTrips(50);

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": "Upcoming Trips — CONSOUL INDIA",
    "numberOfItems": trips.length,
    "itemListElement": trips.map((trip, index) => ({
      "@type": "ListItem",
      "position": index + 1,
      "item": {
        "@type": "TouristTrip",
        "name": trip.title,
        "description": trip.description,
        "url": canonicalUrl(`/trip/${trip.slug || trip.id}`),
        "image": trip.images?.[0]?.url || canonicalUrl("/images/og-cover.jpg"),
        "touristType": [
          "Youth Group Travelers",
          "Verified University & Institute Students",
          "Female-Safe Group Travelers",
        ],
        "provider": {
          "@type": "TravelAgency",
          "name": SITE_NAME,
          "url": SITE_URL,
        },
        ...(trip.price && {
          "offers": {
            "@type": "Offer",
            "price": trip.price,
            "priceCurrency": "INR",
            "availability": "https://schema.org/InStock",
            "url": canonicalUrl(`/trip/${trip.slug || trip.id}`),
          },
        }),
      },
    })),
  };

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] font-sans">
      <JsonLd data={itemListJsonLd} />
      <Header />
      <UpcomingTripsCatalog
        initialTrips={trips}
        badgeText="Upcoming Departures • Verified University ID • Female-Safe"
        headingWord1="Upcoming"
        headingAccent="trips"
        subtitle="Live pan-India group expeditions open for booking — curated for college students and young travelers verified via official university & institute ID cards to explore safely and exchange culture, thoughts, ideas & careers."
      />
      <Footer />
      <BottomTabBar />
    </div>
  );
}
