export const SITE_DOMAIN = "consoulindia.social";
export const SITE_URL = `https://${SITE_DOMAIN}`;
export const SITE_NAME = "CONSOUL INDIA";
export const BRAND_NAME = "CONSOUL";
export const CONTACT_EMAIL = "con.sol.082025@gmail.com";
export const INSTAGRAM_URL = "https://www.instagram.com/consoul.in";

export const CORE_SEO_KEYWORDS: string[] = [
  // Brand terms
  "CONSOUL",
  "CONSOUL INDIA",
  "consoul",
  "consoul india",
  "consoulindia",
  "consoulindia.social",
  "CONSOUL INDIA travel",
  "consoul travel",
  "consoul india travel",
  "consoul trips",
  "con-soul",
  "con-soul.in",

  // Core search intents requested (Group Travel, Youth Travel, Institute Travel)
  "group travel",
  "group travel India",
  "group trips India",
  "group tour India",
  "curated group travel",
  "youth travel",
  "youth travel India",
  "youth group travel",
  "youth group travel India",
  "youth travel platform",
  "young travelers India",
  "institute travel",
  "institute travel India",
  "institute group tours",
  "college travel India",
  "college group trip",
  "college students trip",
  "college group tour India",
  "university travel India",
  "campus group travel",
  "student travel India",
  "student group tours India",
  "budget college trips India",

  // Community & destination keywords
  "strangers trip India",
  "travel with strangers India",
  "solo group travel India",
  "affordable group trips for students",
  "Manali Sissu Kasol group trip",
  "Himalayas youth group trip",
  "Goa group trip",
  "Uttarakhand youth trip",
  "Rishikesh Mussoorie group trip",
  "Spiti Valley expedition",
  "Rajasthan group tour",
  "Kerala youth backpacking",
  "Bilaspur group trips",
  "Chhattisgarh youth travel",
];

/**
 * Helper to build canonical & OpenGraph URLs on the new primary domain.
 */
export function canonicalUrl(path = ""): string {
  const normalized = path.startsWith("/") ? path : path ? `/${path}` : "";
  return `${SITE_URL}${normalized}`;
}
