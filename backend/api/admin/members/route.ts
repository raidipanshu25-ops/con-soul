import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import {
  ASSIGNABLE_ADMIN_ROLES,
  requireAdmin,
  sanitizeUserForClient,
} from "@/backend/lib/auth-guards";
import { findUserByEmail, normalizeEmail } from "@/backend/lib/user-lookup";

const ALLOWED_ROLES = ASSIGNABLE_ADMIN_ROLES as readonly string[];

// GET: List all users with admin/ambassador roles (sensitive fields stripped)
export async function GET() {
  try {
    const authCheck = await requireAdmin();
    if (!authCheck.ok) return authCheck.response;

    const snapshot = await db
      .collection("users")
      .where("role", "in", [...ALLOWED_ROLES])
      .get();

    const members = snapshot.docs.map((doc) =>
      sanitizeUserForClient(doc.id, doc.data())
    );

    return NextResponse.json({ members }, { status: 200 });
  } catch (error) {
    console.error("Error fetching admin members:", error);
    return NextResponse.json(
      { error: "Failed to fetch admin members" },
      { status: 500 }
    );
  }
}

// POST: Grant admin/ambassador access — update a user's role by email
export async function POST(req: NextRequest) {
  try {
    const authCheck = await requireAdmin();
    if (!authCheck.ok) return authCheck.response;

    const { email, role } = await req.json();

    if (typeof email !== "string" || typeof role !== "string" || !email.trim() || !role.trim()) {
      return NextResponse.json(
        { error: "Email and role are required" },
        { status: 400 }
      );
    }

    if (!ALLOWED_ROLES.includes(role)) {
      return NextResponse.json(
        { error: `Invalid role. Must be one of: ${ALLOWED_ROLES.join(", ")}` },
        { status: 400 }
      );
    }

    const userDoc = await findUserByEmail(normalizeEmail(email));

    if (!userDoc) {
      return NextResponse.json(
        { error: "No user found with that email address" },
        { status: 404 }
      );
    }

    await userDoc.ref.update({
      role,
      roleUpdatedAt: new Date().toISOString(),
    });

    return NextResponse.json(
      {
        message: `Role updated to "${role}" for ${normalizeEmail(email)}`,
        user: sanitizeUserForClient(userDoc.id, { ...userDoc.data(), role }),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error granting admin access:", error);
    return NextResponse.json(
      { error: "Failed to grant admin access" },
      { status: 500 }
    );
  }
}

// DELETE: Revoke admin/ambassador access — reset user's role to "customer"
export async function DELETE(req: NextRequest) {
  try {
    const authCheck = await requireAdmin();
    if (!authCheck.ok) return authCheck.response;

    const { userId } = await req.json();

    if (typeof userId !== "string" || !userId.trim()) {
      return NextResponse.json(
        { error: "User ID is required" },
        { status: 400 }
      );
    }

    const userRef = db.collection("users").doc(userId.trim());
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    await userRef.update({
      role: "customer",
      roleUpdatedAt: new Date().toISOString(),
    });

    return NextResponse.json(
      { message: "Admin access revoked successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error revoking admin access:", error);
    return NextResponse.json(
      { error: "Failed to revoke admin access" },
      { status: 500 }
    );
  }
}
