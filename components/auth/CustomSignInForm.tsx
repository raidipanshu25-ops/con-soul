"use client";
import { useClerk, useSignIn, useUser } from "@clerk/nextjs";
import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Mail, LogOut, LayoutDashboard } from "lucide-react";
import Google from "@/public/icons/Google.png";
import logo from "@/public/images/logo.png";
import Image from "next/image";

const DASHBOARD_ATTEMPT_KEY = "consoul_clerk_dash_ts";

function getSafeRedirectTarget(rawRedirect: string | null): string {
  if (!rawRedirect) return "/dashboard";
  if (rawRedirect.startsWith("/dashboard")) return rawRedirect;
  try {
    const parsed = new URL(rawRedirect);
    if (parsed.pathname.startsWith("/dashboard")) {
      return `${parsed.pathname}${parsed.search}`;
    }
  } catch {}
  return "/dashboard";
}

export default function CustomSignInForm() {
  const { signIn, setActive, isLoaded } = useSignIn();
  const { client, session, signOut } = useClerk();
  const { isSignedIn, user } = useUser();
  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [pendingOtp, setPendingOtp] = useState(false);
  const [pendingGoogle, setPendingGoogle] = useState(false);
  const [pendingSessionAction, setPendingSessionAction] = useState(false);
  const [sessionExistsDetected, setSessionExistsDetected] = useState(false);
  const [serverBounceDetected, setServerBounceDetected] = useState(false);
  const [pendingVerification, setPendingVerification] = useState<any>(null);
  const router = useRouter();
  const searchParams = useSearchParams();

  const targetUrl = getSafeRedirectTarget(searchParams.get("redirect_url"));
  const existingSession =
    session ||
    client?.sessions?.find((s) => s.status === "active") ||
    client?.sessions?.[0] ||
    null;
  const hasExistingSession = Boolean(isSignedIn || existingSession || sessionExistsDetected);

  useEffect(() => {
    try {
      const hasRedirect = Boolean(searchParams.get("redirect_url"));
      const lastAttempt = Number(sessionStorage.getItem(DASHBOARD_ATTEMPT_KEY) || "0");
      if (hasRedirect && (isSignedIn || existingSession) && Date.now() - lastAttempt < 10000) {
        setServerBounceDetected(true);
      }
    } catch {}
  }, [searchParams, isSignedIn, existingSession]);

  // Show toast if redirected back with google_error param
  useEffect(() => {
    if (searchParams.get("google_error")) {
      toast({
        title: "Google sign in failed",
        description: "No account found for this Google user.",
        variant: "destructive",
      });
      // Remove the param from the URL for future attempts
      const params = new URLSearchParams(window.location.search);
      params.delete("google_error");
      const newUrl =
        window.location.pathname +
        (params.toString() ? "?" + params.toString() : "");
      window.history.replaceState({}, "", newUrl);
    }
  }, [searchParams]);

  const activateAndEnterDashboard = async (sessionId?: string) => {
    const resolvedId = sessionId || existingSession?.id;
    setPendingSessionAction(true);
    try {
      if (resolvedId && setActive) {
        await setActive({ session: resolvedId });
      }
      try {
        sessionStorage.setItem(DASHBOARD_ATTEMPT_KEY, String(Date.now()));
      } catch {}
      window.location.href = targetUrl;
    } catch (err: any) {
      toast({
        title: "Could not resume session",
        description: err?.errors?.[0]?.message || "Try signing out and signing in fresh.",
        variant: "destructive",
      });
      setPendingSessionAction(false);
    }
  };

  const handleResetSession = async () => {
    setPendingSessionAction(true);
    try {
      try {
        sessionStorage.removeItem(DASHBOARD_ATTEMPT_KEY);
      } catch {}
      await signOut();
      setSessionExistsDetected(false);
      setServerBounceDetected(false);
      window.location.href = "/sign-in";
    } catch (err: any) {
      toast({
        title: "Reset failed",
        description: err?.errors?.[0]?.message || "Could not sign out current session.",
        variant: "destructive",
      });
      setPendingSessionAction(false);
    }
  };

  // Start email OTP flow
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded) return;
    setPendingOtp(true);
    try {
      const res = await signIn.create({
        identifier: email,
        strategy: "email_code",
      });
      if (res.status === "complete") {
        await activateAndEnterDashboard(res.createdSessionId || undefined);
        return;
      }
      if (res.status === "needs_first_factor") {
        setOtpSent(true);
        setPendingVerification(res);
        toast({
          title: "OTP sent",
          description: "Check your email for the code.",
        });
      }
    } catch (err: any) {
      const code = err?.errors?.[0]?.code;
      const msg = err?.errors?.[0]?.message || "Could not send OTP.";
      if (code === "session_exists" || /session already exists/i.test(msg)) {
        setSessionExistsDetected(true);
        if (!serverBounceDetected && existingSession?.id) {
          await activateAndEnterDashboard(existingSession.id);
          return;
        }
        toast({
          title: "Session already exists",
          description: "Use Continue to Dashboard or Reset Session below.",
        });
      } else {
        toast({
          title: "Sign in failed",
          description: msg,
          variant: "destructive",
        });
      }
    } finally {
      setPendingOtp(false);
    }
  };

  // Verify OTP
  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded || !pendingVerification) return;
    setPendingOtp(true);
    try {
      const res = await pendingVerification.attemptFirstFactor({
        strategy: "email_code",
        code: otp,
      });
      if (res.status === "complete") {
        await activateAndEnterDashboard(res.createdSessionId || undefined);
      } else {
        toast({
          title: "Sign in failed",
          description: "Invalid code.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Sign in failed",
        description: err?.errors?.[0]?.message || "Invalid code.",
        variant: "destructive",
      });
    } finally {
      setPendingOtp(false);
    }
  };

  // Google OAuth
  const handleGoogle = async () => {
    if (!isLoaded) return;
    setPendingGoogle(true);
    try {
      await signIn.authenticateWithRedirect({
        strategy: "oauth_google",
        redirectUrl: "/sign-in/sso-callback",
        redirectUrlComplete: targetUrl,
        // @ts-ignore
        customOAuthParams: { prompt: "select_account" },
      } as any);
    } catch (err: any) {
      const code = err?.errors?.[0]?.code;
      const msg = err?.errors?.[0]?.message || "Could not sign in with Google.";
      if (code === "session_exists" || /session already exists/i.test(msg)) {
        setSessionExistsDetected(true);
        if (!serverBounceDetected && existingSession?.id) {
          await activateAndEnterDashboard(existingSession.id);
          return;
        }
        toast({
          title: "Session already exists",
          description: "Use Continue to Dashboard or Reset Session below.",
        });
      } else {
        console.error("Google sign in error:", err);
        toast({
          title: "Google sign in failed",
          description: msg,
          variant: "destructive",
        });
      }
    } finally {
      setPendingGoogle(false);
    }
  };

  return (
    <div style={{ fontFamily: "var(--font-primary)" }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/")}
          aria-label="Back to home"
          title="Back to home"
          className="hover:bg-white/10"
          style={{
            color: "#9ca3af",
            borderRadius: "8px",
          }}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>

        <div className="text-center flex-1">
          <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-white p-0.5 ring-2 ring-white/30 overflow-hidden flex items-center justify-center shadow-md">
            <Image src={logo} alt="CONSOUL INDIA logo" width={52} height={52} className="w-full h-full object-contain rounded-full" />
          </div>
          <h2
            className="text-2xl font-bold"
            style={{
              color: "#ffffff",
              fontFamily: "var(--font-heading)",
            }}
          >
            Welcome Back
          </h2>
          <p className="text-sm mt-1" style={{ color: "#9ca3af" }}>
            Sign in to access your CONSOUL INDIA dashboard
          </p>
        </div>
      </div>

      {/* Active / Existing Clerk Session Banner */}
      {hasExistingSession && (
        <div className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-left space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">
            Active Clerk Session Detected
          </div>
          <p className="text-xs text-gray-300 leading-relaxed">
            {serverBounceDetected ? (
              <>
                Your browser has an active Clerk session
                {user?.primaryEmailAddress?.emailAddress ? ` (${user.primaryEmailAddress.emailAddress})` : ""}, but the server redirected <code className="text-amber-300">/dashboard</code> back here. Ensure <code className="text-amber-300">CLERK_SECRET_KEY</code> in Vercel matches your Production Clerk instance, or reset the session below.
              </>
            ) : (
              <>
                You are already signed in
                {user?.primaryEmailAddress?.emailAddress ? ` as ${user.primaryEmailAddress.emailAddress}` : ""}. Continue straight to the dashboard or reset your session to switch accounts.
              </>
            )}
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <Button
              type="button"
              onClick={() => activateAndEnterDashboard()}
              disabled={pendingSessionAction}
              className="flex-1 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
            >
              <LayoutDashboard className="w-3.5 h-3.5 mr-1.5" />
              {pendingSessionAction ? "Opening..." : "Continue to Dashboard"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleResetSession}
              disabled={pendingSessionAction}
              className="flex-1 border-white/20 bg-black/50 text-gray-200 hover:bg-white/10 text-xs"
            >
              <LogOut className="w-3.5 h-3.5 mr-1.5" />
              Sign Out &amp; Reset
            </Button>
          </div>
        </div>
      )}

      {/* Email/OTP Form */}
      {!otpSent ? (
        <form onSubmit={handleEmailSubmit} className="mb-6">
          <div className="mb-4">
            <label
              className="block text-sm font-medium mb-2"
              style={{ color: "#d1d5db" }}
            >
              Email Address
            </label>
            <div className="relative">
              <Mail
                className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4"
                style={{ color: "#6b7280" }}
              />
              <Input
                type="email"
                placeholder="Enter your email address"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={pendingOtp || pendingGoogle}
                className="pl-10"
                style={{
                  backgroundColor: "#111111",
                  borderColor: "#333333",
                  color: "#ffffff",
                  fontSize: "14px",
                }}
              />
            </div>
          </div>

          <Button
            type="submit"
            className="w-full mb-4 hover:opacity-90 transition-opacity"
            disabled={pendingOtp || pendingGoogle}
            style={{
              backgroundColor: "#d97706",
              color: "#ffffff",
              fontWeight: "600",
              padding: "12px",
              borderRadius: "8px",
              border: "none",
            }}
          >
            {pendingOtp ? (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Sending OTP...
              </div>
            ) : (
              "Send Verification Code"
            )}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleOtpSubmit} className="mb-6">
          <div className="mb-4">
            <label
              className="block text-sm font-medium mb-2"
              style={{ color: "#d1d5db" }}
            >
              Verification Code
            </label>
            <Input
              type="text"
              placeholder="Enter 6-digit code"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              required
              disabled={pendingOtp || pendingGoogle}
              maxLength={6}
              className="text-center text-lg tracking-widest"
              style={{
                backgroundColor: "#111111",
                borderColor: "#333333",
                color: "#ffffff",
                fontSize: "16px",
                letterSpacing: "0.2em",
              }}
            />
            <p
              className="text-xs mt-2 text-center"
              style={{ color: "#9ca3af" }}
            >
              Check your email for the verification code
            </p>
          </div>

          <Button
            type="submit"
            className="w-full mb-4 hover:opacity-90 transition-opacity"
            disabled={pendingOtp || pendingGoogle}
            style={{
              backgroundColor: "#16a34a",
              color: "#ffffff",
              fontWeight: "600",
              padding: "12px",
              borderRadius: "8px",
              border: "none",
            }}
          >
            {pendingOtp ? (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Verifying...
              </div>
            ) : (
              "Verify & Sign In"
            )}
          </Button>

          <Button
            type="button"
            variant="ghost"
            className="w-full text-sm hover:bg-white/10"
            onClick={() => {
              setOtpSent(false);
              setOtp("");
              setPendingVerification(null);
            }}
            style={{ color: "#9ca3af" }}
          >
            ← Back to email
          </Button>
        </form>
      )}

      {/* Divider */}
      <div className="flex items-center my-6">
        <div
          className="flex-grow border-t"
          style={{ borderColor: "#333333" }}
        />
        <span className="mx-4 text-xs font-medium" style={{ color: "#6b7280" }}>
          OR
        </span>
        <div
          className="flex-grow border-t"
          style={{ borderColor: "#333333" }}
        />
      </div>

      {/* Google Sign In */}
      <Button
        type="button"
        variant="outline"
        onClick={handleGoogle}
        disabled={pendingGoogle || pendingOtp}
        className="w-full hover:bg-white/5"
        style={{
          backgroundColor: "#000000",
          borderColor: "#333333",
          color: "#ffffff",
          fontWeight: "500",
          padding: "12px",
          borderRadius: "8px",
        }}
      >
        {pendingGoogle ? (
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
            Redirecting...
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <Image alt="Google" width={32} height={32} src={Google} />
            Continue with Google
          </div>
        )}
      </Button>

      {/* Footer */}
    </div>
  );
}
