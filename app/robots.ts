import type { MetadataRoute } from "next";
import { SITE_URL } from "@/frontend/lib/seo";

const PUBLIC_ALLOW_PATHS = [
  "/",
  "/upcoming-trips",
  "/trips",
  "/past-trips",
  "/trip/",
  "/ambassadors",
  "/captains",
  "/about",
  "/contact",
  "/privacy-policy",
  "/terms",
  "/refund-policy",
  "/favicon.ico",
  "/favicon-16x16.png",
  "/favicon-32x32.png",
  "/android-chrome-192x192.png",
  "/android-chrome-512x512.png",
  "/apple-touch-icon.png",
  "/icon.png",
  "/images/",
];

const PRIVATE_DISALLOW_PATHS = [
  "/dashboard",
  "/dashboard/",
  "/my-trips",
  "/my-trips/",
  "/profile",
  "/auth/",
  "/api/",
  "/sign-in",
];

const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "Google-Extended",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "PerplexityBot",
  "meta-externalagent",
  "Applebot-Extended",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: PUBLIC_ALLOW_PATHS,
        disallow: PRIVATE_DISALLOW_PATHS,
      },
      ...AI_CRAWLERS.map((userAgent) => ({
        userAgent,
        allow: PUBLIC_ALLOW_PATHS,
        disallow: PRIVATE_DISALLOW_PATHS,
      })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
