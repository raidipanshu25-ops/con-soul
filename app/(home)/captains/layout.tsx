import { Metadata } from "next";
import { CORE_SEO_KEYWORDS, SITE_NAME, canonicalUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Trip Captains — Lead Youth & Institute Expeditions",
  description:
    "Join CONSOUL INDIA as an expedition Captain. Lead group travel squads of 18-24 college students and young travelers safely across India.",
  keywords: [
    ...CORE_SEO_KEYWORDS,
    "CONSOUL trip captain",
    "youth travel leader India",
    "college trip coordinator",
    "institute tour leader",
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
  return <>{children}</>;
}
