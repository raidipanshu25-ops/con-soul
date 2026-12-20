"use client";

import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";

/** Completes Clerk OAuth redirect callbacks before navigating to the admin dashboard. */
export default function SignInSSOCallbackPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-black px-4">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-white/10 border-t-amber-500 rounded-full animate-spin mx-auto mb-4" />
        <p className="text-sm text-gray-400">Completing sign-in...</p>
      </div>
      <AuthenticateWithRedirectCallback
        signInFallbackRedirectUrl="/dashboard"
        signUpFallbackRedirectUrl="/dashboard"
      />
    </div>
  );
}
