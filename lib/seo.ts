export const SITE_DOMAIN = "consoulindia.social";
export const SITE_URL = `https://${SITE_DOMAIN}`;
export const SITE_NAME = "CONSOUL INDIA";
export const BRAND_NAME = "CONSOUL";
export const CONTACT_EMAIL = "contact@consoulindia.social";
export const INSTAGRAM_URL = "https://www.instagram.com/consoul.in";

export const CORE_SEO_KEYWORDS: string[] = [
  // Brand terms (current + legacy continuity)
  "CONSOUL INDIA",
  "CONSOUL",
  "consoul",
  "consoulindia",
  "consoul india",
  "consoulindia.social",
  "CONSOUL INDIA travel",
  "consoul india travel",
  "consoul travel",
  "consoul trips",
  "consoul.in",
  "con-soul.in",
  "con-soul",

  // Proven high-intent youth & student group travel terms
  "group trip",
  "group travel",
  "group trips India",
  "group travel India",
  "group tour India",
  "group travel platform India",
  "curated group travel",
  "youth group travel India",
  "youth travel",
  "youth travel India",
  "youth travel platform",
  "young travelers India",
  "strangers trip",
  "strangers trip India",
  "travel with strangers",
  "travel with strangers India",
  "college students trip",
  "college trip India",
  "college group trip",
  "college group tour",
  "college group tour India",
  "travel for college students India",
  "affordable group trips India",
  "budget group trips for students",
  "budget travel India",
  "solo travel group India",
  "solo group travel India",
  "solo travel India",

  // Pan-India expansion & Institute travel
  "pan India travel",
  "pan India group travel",
  "pan India college travel",
  "institute travel",
  "institute travel India",
  "institute group tours",
  "university travel India",
  "campus group travel",
  "student travel India",
  "student group tours India",
  "travel India",
  "India travel",
  "tour packages India",
  "backpacking India",
  "adventure trips India",
  "adventure travel India",
  "adventure tours India",
  "travel community India",

  // Culture, thoughts, idea & career exchange vision
  "cultural exchange travel India",
  "student networking travel India",
  "cross campus travel community",
  "idea exchange travel community",
  "career networking trips India",
  "travel for culture and ideas",
  "youth leadership travel India",
  "IIT NIT IIM college trips",

  // Female safety & verified university/institute ID card onboarding
  "safe travel for female travelers India",
  "female friendly group trips India",
  "women safe youth travel India",
  "safe group travel for girls India",
  "verified institute ID card travel",
  "verified university student travel India",
  "ID verified group trips India",
  "safe college trips India",

  // Regional & pan-India destinations (including Bilaspur/Chhattisgarh origin)
  "group trips Himalayas",
  "Himalayas youth group trip",
  "Manali Sissu Kasol group trip",
  "Goa group trip",
  "Rajasthan group travel",
  "Rajasthan group tour",
  "Kerala youth backpacking",
  "Uttarakhand group trip",
  "Uttarakhand youth trip",
  "Rishikesh group tour",
  "Rishikesh Mussoorie group trip",
  "Spiti Valley expedition",
  "Kashmir group tour",
  "Meghalaya Sikkim group travel",
  "Vizag group tour",
  "Vizag Araku trip",
  "Andaman island trip",
  "Varanasi Hampi group trip",
  "group trips from Bilaspur",
  "youth travel Chhattisgarh",
  "Bilaspur Chhattisgarh group trips",
];

/**
 * Helper to build canonical & OpenGraph URLs on the new primary domain.
 */
export function canonicalUrl(path = ""): string {
  const normalized = path.startsWith("/") ? path : path ? `/${path}` : "";
  return `${SITE_URL}${normalized}`;
}
