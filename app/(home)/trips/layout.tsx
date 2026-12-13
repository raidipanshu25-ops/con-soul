import { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { CORE_SEO_KEYWORDS, SITE_NAME, canonicalUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Upcoming Group Trips, Youth & Institute Expeditions",
  description:
    "Browse upcoming group travel, youth travel & institute college expeditions by CONSOUL INDIA — Manali, Sissu, Kasol, Himalayas, Goa & more. Reserve your seat with easy deposit.",
  keywords: [
    ...CORE_SEO_KEYWORDS,
    "upcoming group trips India",
    "Manali New Year group trip",
    "book youth group travel India",
    "college group tour packages India",
  ],
  openGraph: {
    title: "Upcoming Group Travel & Youth Trips | CONSOUL INDIA",
    description:
      "Curated youth group expeditions & institute trips across Himalayas and coastal India with CONSOUL INDIA.",
    type: "website",
    url: canonicalUrl("/trips"),
    siteName: SITE_NAME,
    images: [{ url: "/images/og-cover.jpg", width: 1200, height: 630, alt: "CONSOUL INDIA Upcoming Expeditions" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Upcoming Group Trips | CONSOUL INDIA",
    description: "Explore upcoming youth and institute group travel departures by CONSOUL.",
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
