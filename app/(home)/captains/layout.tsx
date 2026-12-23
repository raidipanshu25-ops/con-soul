import { Metadata } from "next";
import { CORE_SEO_KEYWORDS, SITE_NAME, canonicalUrl } from "@/frontend/lib/seo";

export const metadata: Metadata = {
  title: "Trip Captains — Lead Safe Pan-India Youth & Institute Expeditions",
  description:
    "Become a CONSOUL INDIA expedition Captain. Guide female-safe, institute-ID-verified pan-India travel squads built for cultural, thought, idea & career exchange.",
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
  return <>{children}</>;
}
