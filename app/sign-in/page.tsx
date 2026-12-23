"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import CustomSignInForm from "@/frontend/components/auth/CustomSignInForm";
import { ClerkLoadErrorNotice } from "@/frontend/components/auth/ClerkLoadErrorNotice";

const DASHBOARD_ATTEMPT_KEY = "consoul_clerk_dash_ts";

export default function SignInPage() {
  const router = useRouter();
  const { isSignedIn, isLoaded } = useUser();
  const [loadTimedOut, setLoadTimedOut] = useState(false);

  useEffect(() => {
    if (isLoaded) {
      setLoadTimedOut(false);
      if (isSignedIn) {
        // Avoid infinite bounce loop if server middleware rejected __session and redirected back
        let recentBounce = false;
        try {
          const hasRedirectParam = new URLSearchParams(window.location.search).has("redirect_url");
          const lastAttempt = Number(sessionStorage.getItem(DASHBOARD_ATTEMPT_KEY) || "0");
          recentBounce = hasRedirectParam && Date.now() - lastAttempt < 10000;
          if (!recentBounce) {
            sessionStorage.setItem(DASHBOARD_ATTEMPT_KEY, String(Date.now()));
          }
        } catch {}

        if (!recentBounce) {
          router.replace("/dashboard");
        }
      }
      return;
    }
    const timer = setTimeout(() => setLoadTimedOut(true), 4500);
    return () => clearTimeout(timer);
  }, [isLoaded, isSignedIn, router]);

  // Show loading state or domain-SSL diagnostic notice while checking auth
  if (!isLoaded) {
    return (
      <div
        className="min-h-screen flex items-center justify-center bg-black px-4"
        style={{
          fontFamily: "var(--font-primary)",
        }}
      >
        {loadTimedOut ? (
          <ClerkLoadErrorNotice />
        ) : (
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-white/10 border-t-gold rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-400">Loading...</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 relative overflow-hidden bg-black"
      style={{
        fontFamily: "var(--font-primary)",
      }}
    >
      {/* Background Elements */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-foreground/10 via-black to-black opacity-50" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))]" />

      {/* Main Content Container */}
      <div
        className="relative z-10 w-full max-w-md mx-4 p-8 rounded-2xl backdrop-blur-xl"
        style={{
          backgroundColor: "rgba(17, 17, 17, 0.8)",
          border: "1px solid rgba(255, 255, 255, 0.1)",
          boxShadow: "0 0 40px -10px rgba(217, 119, 6, 0.1)",
        }}
      >
        <Suspense fallback={<div className="text-sm text-gray-400 text-center">Loading sign in...</div>}>
          <CustomSignInForm />
        </Suspense>
      </div>

      {/* Bottom Branding */}
      <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 text-center z-10">
        <p className="text-sm text-gray-500">
          © {new Date().getFullYear()} CONSOUL INDIA. All rights reserved.
        </p>
      </div>
    </div>
  );
}
