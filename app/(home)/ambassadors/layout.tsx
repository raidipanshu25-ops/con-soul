import { Metadata } from "next";
import { JsonLd } from "@/frontend/components/seo/JsonLd";
import { CORE_SEO_KEYWORDS, SITE_NAME, SITE_URL, canonicalUrl } from "@/frontend/lib/seo";

export const metadata: Metadata = {
  title: "Campus Ambassador Program",
  description:
    "Represent CONSOUL INDIA at your university or institute. Build a female-safe student travel community and earn rewards on group departures.",
  keywords: [
    ...CORE_SEO_KEYWORDS,
    "campus ambassador India",
    "verified university travel network",
    "institute travel coordinator",
    "student cultural and career exchange travel",
  ],
  openGraph: {
    title: "CONSOUL Campus Ambassador — Pan-India Verified Institute Network",
    description: "Represent CONSOUL INDIA at your university, connect verified campuses nationwide, and foster culture, ideas & career exchange.",
    type: "website",
    url: canonicalUrl("/ambassadors"),
    siteName: SITE_NAME,
    images: [{ url: "/images/og-cover.jpg", width: 1200, height: 630, alt: "CONSOUL INDIA Campus Ambassador Program" }],
  },
  alternates: {
    canonical: canonicalUrl("/ambassadors"),
  },
};

export default function AmbassadorsLayout({ children }: { children: React.ReactNode }) {
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": `${SITE_URL}/` },
      { "@type": "ListItem", "position": 2, "name": "Campus Ambassadors", "item": canonicalUrl("/ambassadors") },
    ],
  };

  return (
    <>
      <JsonLd data={breadcrumbJsonLd} />
      {children}
    </>
  );
}
