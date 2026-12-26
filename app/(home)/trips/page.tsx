import Link from "next/link";
import Header from "@/frontend/components/layout/Header";
import Footer from "@/frontend/components/layout/Footer";
import BottomTabBar from "@/frontend/components/layout/BottomTabBar";
import { UpcomingTripsCatalog } from "@/frontend/components/trips/UpcomingTripsCatalog";
import { JsonLd } from "@/frontend/components/seo/JsonLd";
import { getPublishedTrips } from "@/frontend/lib/trips-data";
import { db } from "@/backend/config/firebase";
import { SITE_NAME, SITE_URL, canonicalUrl } from "@/frontend/lib/seo";
import { ArrowRight, MapPin, Calendar } from "lucide-react";

export const revalidate = 60;

interface CompletedTripItem {
  id: string;
  slug?: string;
  title: string;
  destination: string;
  category: string;
  duration?: string;
  endDate?: string;
}

async function getCompletedTrips(): Promise<CompletedTripItem[]> {
  try {
    const snap = await db
      .collection("trips")
      .where("status", "==", "completed")
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();
    return snap.docs.map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        slug: d.slug || "",
        title: d.title || "Completed Expedition",
        destination: d.destination || "India",
        category: d.category || "Group Tour",
        duration: d.duration || "",
        endDate: d.endDate || "",
      };
    });
  } catch (error) {
    console.error("Failed to fetch completed trips for /trips:", error);
    return [];
  }
}

export default async function TripsPage() {
  const [upcomingTrips, completedTrips] = await Promise.all([
    getPublishedTrips(50),
    getCompletedTrips(),
  ]);

  const allItems = [
    ...upcomingTrips.map((trip) => ({
      name: trip.title,
      url: canonicalUrl(`/trip/${trip.slug || trip.id}`),
    })),
    ...completedTrips.map((trip) => ({
      name: trip.title,
      url: canonicalUrl(`/past-trips/${trip.slug || trip.id}`),
    })),
  ];

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": "All Expeditions — CONSOUL INDIA",
    "numberOfItems": allItems.length,
    "itemListElement": allItems.map((item, idx) => ({
      "@type": "ListItem",
      "position": idx + 1,
      "name": item.name,
      "url": item.url,
    })),
  };

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] font-sans">
      <JsonLd data={itemListJsonLd} />
      <Header />

      {/* Differentiated All-Trips Directory: Live Upcoming + Complete Past Archive */}
      <UpcomingTripsCatalog
        initialTrips={upcomingTrips}
        badgeText="Complete Expedition Directory • Live & Archive"
        headingWord1="All"
        headingAccent="expeditions"
        subtitle="Browse every live departure open for booking alongside our complete archive of completed youth group trips across India."
      />

      {/* Completed Archive Section — differentiates /trips from /upcoming-trips and links every sitemap trip URL */}
      {completedTrips.length > 0 && (
        <section className="container mx-auto px-4 pb-24 max-w-5xl border-t border-[var(--color-border-subtle)] pt-14">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-orange-700 dark:text-orange-400 mb-2">
                Completed Archive
              </p>
              <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-[var(--color-ink)]">
                Past Trips &amp; Reviews
              </h2>
            </div>
            <Link
              href="/past-trips"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-700 dark:text-orange-400 hover:underline"
            >
              View Full Gallery <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {completedTrips.map((trip) => {
              const year = trip.endDate ? new Date(trip.endDate).getUTCFullYear() : NaN;
              return (
                <Link
                  key={trip.id}
                  href={`/past-trips/${trip.slug || trip.id}`}
                  className="group rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas-raised)] p-5 hover:border-orange-500/40 transition-all flex flex-col justify-between gap-4"
                >
                  <div>
                    <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-foreground/[0.06] text-[var(--color-ink-muted)] mb-3">
                      {trip.category}
                    </span>
                    <h3 className="text-base font-bold text-[var(--color-ink)] group-hover:text-orange-700 dark:group-hover:text-orange-400 transition-colors leading-snug">
                      {trip.title}
                    </h3>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[var(--color-ink-muted)] pt-3 border-t border-[var(--color-border-subtle)]">
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      {trip.destination}
                    </span>
                    {Number.isFinite(year) && (
                      <span className="inline-flex items-center gap-1 shrink-0 ml-2">
                        <Calendar className="w-3.5 h-3.5" />
                        {year}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link
              href="/upcoming-trips"
              className="inline-flex items-center gap-2 rounded-full bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs uppercase tracking-wider px-6 py-3 transition-colors"
            >
              Book Upcoming Trips <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border-hover)] text-[var(--color-ink)] font-bold text-xs uppercase tracking-wider px-6 py-3 hover:bg-foreground/5 transition-colors"
            >
              Back to Home
            </Link>
          </div>
        </section>
      )}

      <Footer />
      <BottomTabBar />
    </div>
  );
}
