import { Metadata } from "next";
import { JsonLd } from "@/frontend/components/seo/JsonLd";
import { CORE_SEO_KEYWORDS, SITE_NAME, SITE_URL, canonicalUrl } from "@/frontend/lib/seo";

export const metadata: Metadata = {
  title: "All Expeditions Directory — Upcoming & Past Trips",
  description:
    "Explore the complete CONSOUL INDIA trip archive and live upcoming departures across Manali, Goa, Uttarakhand, Vizag & Chhattisgarh — verified youth travel.",
  keywords: [
    ...CORE_SEO_KEYWORDS,
    "all CONSOUL trips",
    "group trip directory India",
    "upcoming and past expeditions India",
  ],
  openGraph: {
    title: "All Expeditions Directory | CONSOUL INDIA",
    description:
      "Browse every upcoming departure and completed past expedition by CONSOUL INDIA across India.",
    type: "website",
    url: canonicalUrl("/trips"),
    siteName: SITE_NAME,
    images: [{ url: "/images/og-cover.jpg", width: 1200, height: 630, alt: "CONSOUL INDIA All Expeditions" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "All Expeditions Directory | CONSOUL INDIA",
    description: "Every live departure and completed youth group trip from CONSOUL INDIA.",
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
    "name": "All Expeditions Directory — CONSOUL INDIA",
    "description": "Complete directory of live upcoming departures and completed youth group trips across India.",
    "url": canonicalUrl("/trips"),
    "isPartOf": {
      "@type": "WebSite",
      "name": SITE_NAME,
      "url": `${SITE_URL}/`,
    },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
      { "@type": "ListItem", "position": 2, "name": "All Trips", "item": canonicalUrl("/trips") },
    ],
  };

  return (
    <>
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      {children}
    </>
  );
}
