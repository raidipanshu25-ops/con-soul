import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// ──────────────────────────────────────────────────────────────
// AUTH SEPARATION:
//   • Clerk   → Admin dashboard only (/dashboard/*)
//   • NextAuth (Google OAuth) → Client/customer login
//
// The Clerk proxy must NEVER intercept /api/auth/* routes.
// Even without auth.protect(), clerkMiddleware injects headers
// and cookies that break NextAuth's Google OAuth handshake.
// ──────────────────────────────────────────────────────────────

const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
]);

// Routes that should be completely ignored by Clerk (NextAuth handles these)
const isIgnoredRoute = createRouteMatcher([
  "/api/auth(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  // Skip Clerk entirely for NextAuth routes (Google OAuth, callbacks, etc.)
  if (isIgnoredRoute(req)) {
    return;
  }

  if (isProtectedRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Only invoke Clerk middleware on protected admin dashboard, sign-in, and non-NextAuth API routes.
    // Leaving public marketing pages outside Clerk middleware enables true ISR / Edge caching (lower TTFB).
    "/dashboard(.*)",
    "/sign-in(.*)",
    "/(api(?!/auth)|trpc)(.*)",
  ],
};
