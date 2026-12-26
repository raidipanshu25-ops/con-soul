import { Metadata } from "next";
import { JsonLd } from "@/frontend/components/seo/JsonLd";
import { CORE_SEO_KEYWORDS, SITE_NAME, SITE_URL, canonicalUrl } from "@/frontend/lib/seo";

export const metadata: Metadata = {
  title: "Trip Captains — Lead Group Expeditions",
  description:
    "Become a CONSOUL INDIA Trip Captain and lead curated, female-safe youth expeditions for verified campus groups across India.",
  keywords: [
    ...CORE_SEO_KEYWORDS,
    "CONSOUL trip captain",
    "female-safe travel leader India",
    "verified institute expedition captain",
    "pan India travel host",
  ],
  openGraph: {
    title: "Trip Captains | CONSOUL INDIA Group Travel",
    description: "Lead curated youth travel & institute expeditions across India with CONSOUL.",
    type: "website",
    url: canonicalUrl("/captains"),
    siteName: SITE_NAME,
    images: [{ url: "/images/og-cover.jpg", width: 1200, height: 630, alt: "CONSOUL INDIA Trip Captains" }],
  },
  alternates: {
    canonical: canonicalUrl("/captains"),
  },
};

export default function CaptainsLayout({ children }: { children: React.ReactNode }) {
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
      { "@type": "ListItem", "position": 2, "name": "Trip Captains", "item": canonicalUrl("/captains") },
    ],
  };

  return (
    <>
      <JsonLd data={breadcrumbJsonLd} />
      {children}
    </>
  );
}
