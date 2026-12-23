import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/backend/lib/auth";
import { findUserByEmail, normalizeEmail } from "@/backend/lib/user-lookup";

export const ADMIN_ROLES = new Set([
    "super_admin",
    "trip_manager",
    "ambassador_coordinator",
    "support",
]);

export const ASSIGNABLE_ADMIN_ROLES = [
    "super_admin",
    "trip_manager",
    "ambassador_coordinator",
    "support",
    "ambassador",
] as const;

export const ALLOWED_IMAGE_HOSTS = new Set([
    "i.ibb.co",
    "img.clerk.com",
    "lh3.googleusercontent.com",
    "images.unsplash.com",
]);

export type AdminAuthResult =
    | { ok: true; source: "clerk"; userId: string; email?: string; role: string }
    | { ok: true; source: "nextauth"; email: string; role: string }
    | { ok: false; response: NextResponse };

/**
 * Verifies the caller is an authorized admin:
 * - Clerk session (dedicated admin dashboard auth in proxy.ts; optionally constrained via CLERK_ADMIN_USER_IDS), OR
 * - NextAuth session whose Firestore user document holds a role in ADMIN_ROLES.
 * Normal NextAuth customers always receive 403 Forbidden.
 */
export async function requireAdmin(): Promise<AdminAuthResult> {
    const { userId } = await auth();
    if (userId) {
        const allowlistRaw = (process.env.CLERK_ADMIN_USER_IDS || "").trim();
        if (allowlistRaw) {
            const allowlist = new Set(
                allowlistRaw.split(",").map((s) => s.trim()).filter(Boolean)
            );
            if (!allowlist.has(userId)) {
                return {
                    ok: false,
                    response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
                };
            }
        }
        return { ok: true, source: "clerk", userId, role: "super_admin" };
    }

    const session = await getServerSession(authOptions);
    const email = session?.user?.email ? normalizeEmail(session.user.email) : "";
    if (!email) {
        return {
            ok: false,
            response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
        };
    }

    const userDoc = await findUserByEmail(email);
    const role = String(userDoc?.data()?.role || "");
    if (!ADMIN_ROLES.has(role)) {
        return {
            ok: false,
            response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
        };
    }

    return { ok: true, source: "nextauth", email, role };
}

/**
 * Returns true if the caller is an authenticated admin (non-throwing helper for conditional GET filtering).
 */
export async function isCallerAdmin(): Promise<boolean> {
    const result = await requireAdmin();
    return result.ok;
}

/**
 * Allows either an admin OR the NextAuth owner matching `ownerEmail`.
 */
export async function requireOwnerOrAdmin(
    ownerEmail?: string | null
): Promise<
    | { ok: true; isAdmin: boolean; email?: string; userId?: string }
    | { ok: false; response: NextResponse }
> {
    const adminCheck = await requireAdmin();
    if (adminCheck.ok) {
        return {
            ok: true,
            isAdmin: true,
            email: adminCheck.email,
            userId: adminCheck.source === "clerk" ? adminCheck.userId : undefined,
        };
    }

    const session = await getServerSession(authOptions);
    const sessionEmail = session?.user?.email ? normalizeEmail(session.user.email) : "";
    if (!sessionEmail) {
        return {
            ok: false,
            response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
        };
    }

    const normalizedOwner = normalizeEmail(String(ownerEmail || ""));
    if (!normalizedOwner || normalizedOwner !== sessionEmail) {
        return {
            ok: false,
            response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
        };
    }

    return { ok: true, isAdmin: false, email: sessionEmail };
}

/**
 * Removes sensitive auth/reset fields before serializing a Firestore user doc to JSON.
 */
export function sanitizeUserForClient(
    id: string,
    data: Record<string, unknown>
): Record<string, unknown> {
    const {
        password: _p,
        resetCode: _rc,
        resetCodeExpiry: _rce,
        resetCodeAttempts: _rca,
        ...safe
    } = data;
    return { id, ...safe };
}

export function isSafeHttpsUrl(raw: string): boolean {
    if (!raw) return false;
    try {
        const parsed = new URL(raw);
        return parsed.protocol === "https:";
    } catch {
        return false;
    }
}

export function isAllowedImageUrl(raw: string): boolean {
    if (!raw) return false;
    try {
        const parsed = new URL(raw);
        return parsed.protocol === "https:" && ALLOWED_IMAGE_HOSTS.has(parsed.hostname.toLowerCase());
    } catch {
        return false;
    }
}

export function isAllowedImgbbDeleteUrl(raw: string): boolean {
    try {
        const parsed = new URL(raw);
        const host = parsed.hostname.toLowerCase();
        return parsed.protocol === "https:" && (host === "ibb.co" || host === "api.imgbb.com");
    } catch {
        return false;
    }
}
