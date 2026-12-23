import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { requireAdmin } from "@/backend/lib/auth-guards";

// POST: Approve an ambassador application
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAdmin();
    if (!authResult.ok) return authResult.response;

    const { id } = await params;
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

      const preferredCode = String(applicationData.preferredPromoCode || "");
      let promoCode = preferredCode
        ? preferredCode.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20)
        : `AMB${Date.now().toString(36).toUpperCase()}`;
      if (!promoCode) {
        promoCode = `AMB${Date.now().toString(36).toUpperCase()}`;
      }

      // Check deterministic doc ID to avoid duplicate promo codes under concurrency
      let promoRef = db.collection("promoCodes").doc(promoCode);
      let existingPromoDoc = await tx.get(promoRef);
      let attempts = 0;
      while (existingPromoDoc.exists && attempts < 5) {
        promoCode = `${promoCode.slice(0, 16)}${Math.random().toString(36).substring(2, 5).toUpperCase()}`;
        promoRef = db.collection("promoCodes").doc(promoCode);
        existingPromoDoc = await tx.get(promoRef);
        attempts += 1;
      }
      if (existingPromoDoc.exists) {
        return { error: "Could not allocate a unique promo code", status: 409 as const };
      }

      const userId = typeof applicationData.userId === "string" ? applicationData.userId : "";
      const userRef = userId ? db.collection("users").doc(userId) : null;
      const userDoc = userRef ? await tx.get(userRef) : null;

      const now = new Date().toISOString();

      tx.update(applicationRef, {
        status: "approved",
        reviewedAt: now,
        reviewedBy: reviewer,
        assignedPromoCode: promoCode,
      });

      if (userRef && userDoc?.exists) {
        tx.update(userRef, {
          role: "ambassador",
          ambassadorStatus: "approved",
          promoCode,
          roleUpdatedAt: now,
        });
      }

      tx.set(db.collection("ambassadorProfiles").doc(userId || id), {
        userId: userId || null,
        applicationId: id,
        name: applicationData.fullName || applicationData.name || "",
        email: applicationData.email || "",
        college: applicationData.collegeName || applicationData.college || "",
        phone: applicationData.phone || "",
        promoCode,
        approvedAt: now,
        stats: {
          totalReferrals: 0,
          totalBookings: 0,
          totalEarnings: 0,
          activeMonth: now.slice(0, 7),
        },
        status: "active",
      });

      tx.set(promoRef, {
        code: promoCode,
        type: "ambassador",
        ambassadorId: userId || id,
        discountPercent: 5,
        usageCount: 0,
        isActive: true,
        createdAt: now,
      });

      return { promoCode, status: 200 as const };
    });

    if ("error" in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    return NextResponse.json(
      {
        message: "Application approved successfully",
        promoCode: txResult.promoCode,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error approving ambassador application:", error);
    return NextResponse.json(
      { error: "Failed to approve application" },
      { status: 500 }
    );
  }
}
