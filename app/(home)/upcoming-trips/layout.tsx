import { Metadata } from "next";
import { JsonLd } from "@/frontend/components/seo/JsonLd";
import { CORE_SEO_KEYWORDS, SITE_NAME, SITE_URL, canonicalUrl } from "@/frontend/lib/seo";

export const metadata: Metadata = {
  title: "Upcoming Group Trips in India",
  description:
    "Browse live upcoming CONSOUL INDIA group trips to Manali, Kasol, Himalayas & beyond. Campus-ID verified, female-safe youth travel from Bilaspur & Raipur.",
  keywords: [
    ...CORE_SEO_KEYWORDS,
    "upcoming trips India",
    "upcoming group trips CONSOUL",
    "pan India upcoming youth trips",
    "upcoming college group tours India",
    "Manali Sissu Kasol upcoming trip",
  ],
  openGraph: {
    title: "Upcoming Group Trips in India | CONSOUL INDIA",
    description:
      "Browse live upcoming group travel departures by CONSOUL INDIA. University ID verification keeps every trip female-safe and community-driven.",
    type: "website",
    url: canonicalUrl("/upcoming-trips"),
    siteName: SITE_NAME,
    images: [{ url: "/images/og-cover.jpg", width: 1200, height: 630, alt: "CONSOUL INDIA Upcoming Group Trips" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Upcoming Group Trips | CONSOUL INDIA",
    description: "Book upcoming pan-India youth and verified institute group expeditions on consoulindia.social.",
    images: ["/images/og-cover.jpg"],
  },
  alternates: {
    canonical: canonicalUrl("/upcoming-trips"),
  },
};

export default function UpcomingTripsLayout({ children }: { children: React.ReactNode }) {
  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": "Upcoming Group Trips — CONSOUL INDIA",
    "description":
      "Live upcoming pan-India youth group travel & verified institute expeditions.",
    "url": canonicalUrl("/upcoming-trips"),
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
      { "@type": "ListItem", "position": 2, "name": "Upcoming Trips", "item": canonicalUrl("/upcoming-trips") },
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
