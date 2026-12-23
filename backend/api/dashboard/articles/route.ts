import { db } from "@/backend/config/firebase";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/backend/lib/auth-guards";

export async function GET() {
    try {
        const authCheck = await requireAdmin();
        if (!authCheck.ok) return authCheck.response;

        const snapshot = await db
            .collection("article")
            .orderBy("publishDate", "desc")
            .limit(200)
            .get();
        const data = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
        }));
        return NextResponse.json({ data }, { status: 200 });
    } catch (error) {
        console.error("Error fetching articles:", error);
        return NextResponse.json(
            { error: "Failed to fetch article items" },
            { status: 500 }
        );
    }
}
