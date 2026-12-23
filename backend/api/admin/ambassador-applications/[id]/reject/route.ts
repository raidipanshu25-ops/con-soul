import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { requireAdmin } from "@/backend/lib/auth-guards";

// POST: Reject an ambassador application
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAdmin();
    if (!authResult.ok) return authResult.response;

    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const adminNotes = typeof body?.adminNotes === "string" ? body.adminNotes.slice(0, 2000) : "";
    const reviewer = authResult.source === "clerk" ? authResult.userId : authResult.email;

    const applicationRef = db.collection("ambassadorApplications").doc(id);

    const txResult = await db.runTransaction(async (tx) => {
      const applicationDoc = await tx.get(applicationRef);
      if (!applicationDoc.exists) {
        return { error: "Application not found", status: 404 as const };
      }

      const applicationData = applicationDoc.data() || {};
      if (applicationData.status && applicationData.status !== "pending") {
        return { error: "Application has already been reviewed", status: 409 as const };
      }

      const userId = typeof applicationData.userId === "string" ? applicationData.userId : "";
      const userRef = userId ? db.collection("users").doc(userId) : null;
      const userDoc = userRef ? await tx.get(userRef) : null;
      const now = new Date().toISOString();

      tx.update(applicationRef, {
        status: "rejected",
        reviewedAt: now,
        reviewedBy: reviewer,
        adminNotes,
      });

      if (userRef && userDoc?.exists) {
        tx.update(userRef, {
          ambassadorStatus: "rejected",
        });
      }

      return { status: 200 as const };
    });

    if ("error" in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    return NextResponse.json(
      { message: "Application rejected successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error rejecting ambassador application:", error);
    return NextResponse.json(
      { error: "Failed to reject application" },
      { status: 500 }
    );
  }
}
