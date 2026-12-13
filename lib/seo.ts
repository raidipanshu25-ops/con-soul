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

  // Broad Pan-India Travel & Tours
  "travel India",
  "India travel",
  "pan India travel",
  "pan India group travel",
  "tour packages India",
  "backpacking India",
  "holiday trips India",
  "weekend getaways India",
  "adventure travel India",
  "adventure tours India",
  "budget travel India",
  "solo travel India",
  "solo group travel India",
  "travel community India",

  // Group, Youth & Institute Travel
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
  "pan India college travel",
  "strangers trip India",
  "travel with strangers India",

  // Cultural, Thoughts, Idea & Career Exchange Vision
  "cultural exchange travel India",
  "student networking travel India",
  "cross campus travel community",
  "idea exchange travel community",
  "career networking trips India",
  "travel for culture and ideas",
  "youth leadership travel India",
  "IIT NIT IIM college trips",

  // Female Safety & Verified Institute ID Verification
  "safe travel for female travelers India",
  "female friendly group trips India",
  "women safe youth travel India",
  "safe group travel for girls India",
  "verified institute ID card travel",
  "verified university student travel India",
  "ID verified group trips India",
  "safe college trips India",

  // Popular Destinations across Pan-India
  "Manali Sissu Kasol group trip",
  "Himalayas youth group trip",
  "Goa group trip",
  "Uttarakhand youth trip",
  "Rishikesh Mussoorie group trip",
  "Spiti Valley expedition",
  "Kashmir group tour",
  "Meghalaya Sikkim group travel",
  "Rajasthan group tour",
  "Kerala youth backpacking",
  "Andaman island trip",
  "Varanasi Hampi group trip",
  "Vizag Araku trip",
  "Bilaspur Chhattisgarh group trips",
];

/**
 * Helper to build canonical & OpenGraph URLs on the new primary domain.
 */
export function canonicalUrl(path = ""): string {
  const normalized = path.startsWith("/") ? path : path ? `/${path}` : "";
  return `${SITE_URL}${normalized}`;
}
