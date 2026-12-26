import { MetadataRoute } from "next";
import { SITE_URL } from "@/frontend/lib/seo";

export const dynamic = "force-dynamic";

function toValidDate(val: unknown, fallback: Date): Date {
  if (!val || typeof val !== "string") return fallback;
  const parsed = new Date(val);
  return isNaN(parsed.getTime()) ? fallback : parsed;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = SITE_URL;
  const nowDate = new Date();

  // Use stable lastModified dates for static/legal pages so crawlers don't see fake churn on every request
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${base}/`,                lastModified: nowDate,                  changeFrequency: "daily",   priority: 1.0 },
    { url: `${base}/upcoming-trips`,  lastModified: nowDate,                  changeFrequency: "daily",   priority: 0.95 },
    { url: `${base}/trips`,           lastModified: nowDate,                  changeFrequency: "daily",   priority: 0.9 },
    { url: `${base}/past-trips`,      lastModified: nowDate,                  changeFrequency: "weekly",  priority: 0.85 },
    { url: `${base}/ambassadors`,     lastModified: new Date("2026-12-01"),   changeFrequency: "monthly", priority: 0.75 },
    { url: `${base}/captains`,        lastModified: new Date("2026-12-01"),   changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/about`,           lastModified: new Date("2026-12-01"),   changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/contact`,         lastModified: new Date("2026-12-01"),   changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/privacy-policy`,  lastModified: new Date("2025-11-01"),   changeFrequency: "yearly",  priority: 0.3 },
    { url: `${base}/terms`,           lastModified: new Date("2026-12-01"),   changeFrequency: "yearly",  priority: 0.3 },
    { url: `${base}/refund-policy`,   lastModified: new Date("2026-12-01"),   changeFrequency: "yearly",  priority: 0.3 },
  ];

  let tripPages: MetadataRoute.Sitemap = [];
  try {
    const { db } = await import("@/backend/config/firebase");
    const tripsSnapshot = await db.collection("trips").get();
    tripPages = tripsSnapshot.docs
      .filter((doc) => {
        const status = doc.data()?.status;
        return status === "published" || status === "completed";
      })
      .map((doc) => {
        const data = doc.data();
        const status = data.status;
        const prefix = status === "published" ? "/trip" : "/past-trips";
        // Match canonical slug URLs linked from homepage & catalogs
        const identifier = data.slug || doc.id;
        return {
          url: `${base}${prefix}/${identifier}`,
          lastModified: toValidDate(data.updatedAt || data.createdAt, nowDate),
          changeFrequency: status === "published" ? ("weekly" as const) : ("monthly" as const),
          priority: status === "published" ? 0.9 : 0.8,
        };
      });
  } catch (error) {
    console.error("Sitemap: Failed to fetch trips", error);
    tripPages = [];
  }

  return [...staticPages, ...tripPages];
}
