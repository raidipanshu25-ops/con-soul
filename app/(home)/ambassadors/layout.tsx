import { Metadata } from "next";
import { CORE_SEO_KEYWORDS, SITE_NAME, canonicalUrl } from "@/frontend/lib/seo";

export const metadata: Metadata = {
  title: "Campus Ambassador & Pan-India Institute Travel Network",
  description:
    "Represent CONSOUL INDIA at your verified university or institute. Build pan-India student travel tribes focused on female safety, verified college IDs, and cultural, idea & career exchange.",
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
  return <>{children}</>;
}
