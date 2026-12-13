import { Metadata } from "next";
import { CORE_SEO_KEYWORDS, SITE_NAME, canonicalUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Campus Ambassador & Institute Travel Program",
  description:
    "Lead group travel at your college or university with the CONSOUL INDIA Campus Ambassador Program. Organize institute travel batches, earn commissions & travel free.",
  keywords: [
    ...CORE_SEO_KEYWORDS,
    "campus ambassador India",
    "college travel ambassador program",
    "institute travel coordinator",
    "student travel ambassador CONSOUL",
  ],
  openGraph: {
    title: "CONSOUL Campus Ambassador — Institute & Youth Group Travel",
    description: "Represent CONSOUL INDIA on your campus, organize institute & youth group trips, and earn rewards.",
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
  return <>{children}</>;
}
