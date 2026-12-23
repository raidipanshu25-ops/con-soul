import { Metadata } from 'next';
import { db } from "@/backend/config/firebase";
import { StaticHero } from "@/frontend/components/homepage/StaticHero";
import { UpcomingTrips } from "@/frontend/components/homepage/UpcomingTrips";
import { PreviousTrips } from "@/frontend/components/homepage/PreviousTrips";
import { DestinationGrid } from "@/frontend/components/homepage/DestinationGrid";
import { WhyConsoul } from "@/frontend/components/homepage/WhyConsoul";
import { StrangersSection } from "@/frontend/components/homepage/StrangersSection";
import { NewsletterCapture } from "@/frontend/components/homepage/NewsletterCapture";
import { TrustStrip } from "@/frontend/components/homepage/TrustStrip";
import Footer from "@/frontend/components/layout/Footer";
import Header from "@/frontend/components/layout/Header";
import BottomTabBar from "@/frontend/components/layout/BottomTabBar";
import Link from "next/link";

import { JsonLd } from "@/frontend/components/seo/JsonLd";
import { CORE_SEO_KEYWORDS, SITE_NAME, SITE_URL } from "@/frontend/lib/seo";

export const metadata: Metadata = {
  title: {
    absolute: "CONSOUL INDIA | Youth Group Travel India — Himalayas, Goa, Rajasthan & More",
  },
  description: "CONSOUL INDIA is India's #1 pan-India youth & institute group travel platform. Join 300+ young travelers on curated, female-safe, university ID-verified trips to Himalayas, Goa, Rajasthan, Kerala & more — exchanging culture, thoughts, ideas & careers. Book your next adventure at consoulindia.social.",
  keywords: CORE_SEO_KEYWORDS,
  openGraph: {
    title: "CONSOUL INDIA | Youth Group Travel India",
    description: "India's pan-India youth group travel platform. Join 300+ verified campus & solo travelers across Himalayas, Goa, Rajasthan & Kerala — safe for female travelers to exchange culture, thoughts, ideas & careers.",
    type: 'website',
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [{ url: '/images/og-cover.jpg', width: 1200, height: 630, alt: 'CONSOUL INDIA — Youth Group Travel & Verified Campus Community' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CONSOUL INDIA — Youth Group Travel India',
    description: 'Female-safe pan-India group trips to Himalayas, Goa, Rajasthan & Kerala — verified by university/institute ID cards for culture, idea & career exchange.',
    images: ['/images/og-cover.jpg'],
  },
  alternates: {
    canonical: SITE_URL,
  },
};

// ISR — revalidate every 60 seconds instead of force-dynamic (huge perf win)
export const revalidate = 60;

function serializeDoc(doc: any) {
  const data = doc.data();
  const sanitized: any = { id: doc.id };
  for (const [key, value] of Object.entries(data)) {
    if (value && typeof (value as any).toDate === 'function') {
      sanitized[key] = (value as any).toDate().toISOString();
    } else {
      sanitized[key] = value;
    }
  }
  // Deep clone to ensure no class instances remain
  return JSON.parse(JSON.stringify(sanitized));
}

async function getHomepageData() {
  try {
    // Fetch all data concurrently for better performance
    const [upcomingRes, pastRes, reviewsRes] = await Promise.all([
      db.collection("trips")
        .where("status", "==", "published")
        .orderBy("createdAt", "desc")
        .limit(5)
        .get(),
      db.collection("trips")
        .where("status", "==", "completed")
        .orderBy("createdAt", "desc")
        .limit(6)
        .get(),
      db.collection("reviews")
        .where("status", "==", "approved")
        .get(),
    ]);
    const upcomingTrips = upcomingRes.docs.map(serializeDoc);
    const pastTrips = pastRes.docs.map(serializeDoc);
    
    // Create a map for trip titles just for the reviews
    const tripsMap: Record<string, string> = {};
    pastTrips.forEach((t: any) => { tripsMap[t.id] = t.title; });

    const reviews = reviewsRes.docs.map(doc => {
      const data = serializeDoc(doc);
      return {
        ...data,
        tripName: tripsMap[data.tripId] || 'A Wonderful Trip'
      };
    }) as any[];

    return { upcomingTrips, pastTrips, reviews, allTrips: [...upcomingTrips, ...pastTrips] };
  } catch (error) {
    console.error("Failed to fetch homepage data:", error);
    return { upcomingTrips: [], pastTrips: [], reviews: [], allTrips: [] };
  }
}

export default async function HomePage() {
  const { upcomingTrips, pastTrips, reviews, allTrips } = await getHomepageData();

  // Homepage-only WebSite structured data (Google Site Name requirement)
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": SITE_NAME,
    "alternateName": ["CONSOUL", "CONSOUL INDIA", "consoulindia.social"],
    "url": `${SITE_URL}/`,
    "potentialAction": {
      "@type": "SearchAction",
      "target": { "@type": "EntryPoint", "urlTemplate": `${SITE_URL}/trips?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <main className="relative min-h-screen bg-background">
      <JsonLd data={websiteJsonLd} />

      <Header />

      {/* Fixed Hero Section — CONSOUL branding animation */}
      <div className="fixed inset-0 z-0">
        <StaticHero />
      </div>

      {/* Scrollable Content — overlays the fixed hero */}
      <div className="relative z-10" style={{ marginTop: '100vh' }}>
        <div
          id="trip-cards"
          className="bg-background"
          style={{
            borderRadius: "40px 40px 0 0",
            borderTop: "1px solid var(--color-border-subtle)",
            boxShadow: "0 -8px 40px rgba(0,0,0,0.15)",
            overflow: "hidden",
          }}
        >
          {/* 1. Guarantee Trust Strip */}
          <div className="pt-8 pb-2">
            <TrustStrip variant="guarantees" />
          </div>

          {/* 2. Upcoming Trips List */}
          <div className="mb-12 md:mb-0">
            <UpcomingTrips trips={upcomingTrips} />
          </div>

          {/* 3. Destination Grid */}
          <DestinationGrid tripData={allTrips} />

          {/* 5. Why CONSOUL — Brand Differentiators */}
          <WhyConsoul />

          {/* 5b. Strangers → Friends */}
          <StrangersSection />

          {/* 6. Past Trips Gallery — Social Proof */}
          <PreviousTrips pastTrips={pastTrips} reviews={reviews} />

          {/* 7. Newsletter / Lead Capture */}
          <NewsletterCapture />

          {/* 8. Contact CTA */}
          <div className="flex justify-center pb-10 md:pb-10 mb-20 md:mb-0">
            <Link href="/contact">
              <button className="bg-transparent hover:bg-foreground/5 text-foreground font-semibold py-4 px-10 rounded-xl border-2 border-foreground transition-colors text-base md:text-lg active:scale-95">
                Contact Us
              </button>
            </Link>
          </div>

          {/* 9. SEO Footer */}
          <Footer />
        </div>
      </div>

      <BottomTabBar />
    </main>
  );
}
