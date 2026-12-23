import { Metadata } from "next";
import { JsonLd } from "@/frontend/components/seo/JsonLd";
import { CORE_SEO_KEYWORDS, SITE_NAME, canonicalUrl } from "@/frontend/lib/seo";

export const metadata: Metadata = {
  title: "Upcoming Pan-India Group Trips, Youth & Verified Institute Expeditions",
  description:
    "Explore pan-India group trips, backpacking tours & institute expeditions by CONSOUL INDIA. University & institute ID verification ensures female-safe community travel centered on culture, thoughts, ideas & careers.",
  keywords: [
    ...CORE_SEO_KEYWORDS,
    "upcoming group trips India",
    "pan India travel departures",
    "Manali New Year group trip",
    "safe female group travel India",
    "verified institute ID group tours",
  ],
  openGraph: {
    title: "Upcoming Pan-India Travel & Verified Youth Trips | CONSOUL INDIA",
    description:
      "Female-safe pan-India group expeditions verified via university/institute ID cards — connecting travelers to share culture, thoughts, ideas & careers.",
    type: "website",
    url: canonicalUrl("/trips"),
    siteName: SITE_NAME,
    images: [{ url: "/images/og-cover.jpg", width: 1200, height: 630, alt: "CONSOUL INDIA Upcoming Expeditions" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Upcoming Pan-India Group Trips | CONSOUL INDIA",
    description: "Safe pan-India youth and verified institute group travel for culture, ideas & career connections.",
    images: ["/images/og-cover.jpg"],
  },
  alternates: {
    canonical: canonicalUrl("/trips"),
  },
};

export default function TripsLayout({ children }: { children: React.ReactNode }) {
  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": "Upcoming Group Travel & Youth Expeditions — CONSOUL INDIA",
    "description": "Curated group travel, youth travel and institute trips across India.",
    "url": canonicalUrl("/trips"),
    "isPartOf": {
      "@type": "WebSite",
      "name": SITE_NAME,
      "url": canonicalUrl(),
    },
  };

  return (
    <>
      <JsonLd data={collectionJsonLd} />
      {children}
    </>
  );
}
