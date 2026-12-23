import { NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { requireAdmin } from "@/backend/lib/auth-guards";

// GET: List all ambassador applications sorted by appliedAt desc
export async function GET() {
  try {
    const authResult = await requireAdmin();
    if (!authResult.ok) return authResult.response;

    const applicationsRef = db.collection("ambassadorApplications");
    const snapshot = await applicationsRef.orderBy("appliedAt", "desc").limit(500).get();

    const applications = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    return NextResponse.json({ applications }, { status: 200 });
  } catch (error) {
    console.error("Error fetching ambassador applications:", error);
    return NextResponse.json(
      { error: "Failed to fetch ambassador applications" },
      { status: 500 }
    );
  }
}
