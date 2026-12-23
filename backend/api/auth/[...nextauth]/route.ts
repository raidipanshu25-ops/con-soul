import NextAuth from "next-auth";
import { authOptions } from "@/backend/lib/auth";
import { NextRequest } from "next/server";

const nextAuthHandler = NextAuth(authOptions);

const ALLOWED_HOSTS = new Set([
    "consoulindia.social",
    "www.consoulindia.social",
    "con-soul.in",
    "www.con-soul.in",
]);

function isAllowedHost(host: string): boolean {
    const cleanHost = host.split(":")[0].trim().toLowerCase();
    if (ALLOWED_HOSTS.has(cleanHost)) return true;
    if (process.env.NODE_ENV !== "production") {
        return cleanHost === "localhost" || cleanHost === "127.0.0.1";
    }
    return false;
}

function syncAllowedNextAuthUrl(req: NextRequest) {
    // Only synchronize NEXTAUTH_URL for explicitly allowlisted production/dev hosts (never arbitrary headers)
    if (process.env.NEXTAUTH_URL && process.env.NODE_ENV === "production") {
        const rawHost = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "")
            .split(",")[0]
            .trim();
        if (!rawHost || !isAllowedHost(rawHost)) return;
        const origin = `https://${rawHost}`;
        if (process.env.NEXTAUTH_URL !== origin) {
            process.env.NEXTAUTH_URL = origin;
        }
    }
}

export async function GET(req: NextRequest, ctx: any) {
    syncAllowedNextAuthUrl(req);
    return nextAuthHandler(req, ctx);
}

export async function POST(req: NextRequest, ctx: any) {
    syncAllowedNextAuthUrl(req);
    return nextAuthHandler(req, ctx);
}
