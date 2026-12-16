import NextAuth from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextRequest } from "next/server";

const nextAuthHandler = NextAuth(authOptions);

function ensureCorrectNextAuthUrl(req: NextRequest) {
    const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    const host = rawHost.split(",")[0].trim();
    if (!host) return;

    const isLocal = host.includes("localhost") || host.includes("127.0.0.1");
    const rawProto = req.headers.get("x-forwarded-proto") || (isLocal ? "http" : "https");
    const proto = rawProto.split(",")[0].trim();
    const requestOrigin = `${proto}://${host}`;

    // Always synchronize NEXTAUTH_URL with active host (prevents con-soul.in -> consoulindia.social callback mismatch)
    if (process.env.NEXTAUTH_URL !== requestOrigin) {
        process.env.NEXTAUTH_URL = requestOrigin;
    }
}

export async function GET(req: NextRequest, ctx: any) {
    ensureCorrectNextAuthUrl(req);
    return nextAuthHandler(req, ctx);
}

export async function POST(req: NextRequest, ctx: any) {
    ensureCorrectNextAuthUrl(req);
    return nextAuthHandler(req, ctx);
}
