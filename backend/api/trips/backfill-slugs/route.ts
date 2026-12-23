import { NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { generateSlug } from "@/frontend/lib/utils";
import { requireAdmin } from "@/backend/lib/auth-guards";

// POST /api/trips/backfill-slugs
// One-time endpoint to add slug fields to all existing trips that don't have one.
export async function POST() {
    try {
        const authResult = await requireAdmin();
        if (!authResult.ok) return authResult.response;

        const tripsSnapshot = await db.collection("trips").get();
        let updated = 0;
        let skipped = 0;
        const results: { id: string; title: string; slug: string }[] = [];
        let batch = db.batch();
        let batchOps = 0;

        for (const doc of tripsSnapshot.docs) {
            const data = doc.data();

            if (data.slug || !data.title) {
                skipped++;
                continue;
            }

            const slug = generateSlug(data.title);
            batch.update(doc.ref, { slug });
            batchOps++;
            updated++;
            results.push({ id: doc.id, title: data.title, slug });

            if (batchOps >= 400) {
                await batch.commit();
                batch = db.batch();
                batchOps = 0;
            }
        }

        if (batchOps > 0) {
            await batch.commit();
        }

        return NextResponse.json({
            message: `Backfill complete. Updated: ${updated}, Skipped: ${skipped}`,
            updated,
            skipped,
            results,
        });
    } catch (error) {
        console.error("Error backfilling slugs:", error);
        return NextResponse.json(
            { error: "Failed to backfill slugs" },
            { status: 500 }
        );
    }
}
