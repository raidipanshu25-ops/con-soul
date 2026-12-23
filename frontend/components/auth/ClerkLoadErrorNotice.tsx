"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw, ArrowLeft } from "lucide-react";

export function ClerkLoadErrorNotice({
  onRetry,
}: {
  onRetry?: () => void;
}) {
  return (
    <div className="relative z-10 w-full max-w-md mx-4 p-7 rounded-2xl border border-amber-500/30 bg-[#111111] text-white shadow-2xl space-y-5">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
          <AlertTriangle className="w-5 h-5 text-amber-400" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-white leading-tight">
            Team Portal Authentication Unavailable
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Clerk failed to load from the configured domain
          </p>
        </div>
      </div>

      <p className="text-xs text-zinc-300 leading-relaxed">
        The Clerk authentication script (<code className="text-amber-300">clerk.browser.js</code>) could not establish an SSL connection—typically because{" "}
        <code className="text-amber-300">NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> is still linked to an old domain (<code className="text-amber-300">clerk.con-soul.in</code>). Update your primary domain to{" "}
        <strong className="text-white">consoulindia.social</strong> in Clerk Dashboard &amp; Vercel environment variables.
      </p>

      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
        <button
          type="button"
          onClick={onRetry || (() => window.location.reload())}
          className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-black font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
        <Link
          href="/auth/login"
          className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-white/15 hover:bg-white/10 text-white font-semibold text-xs uppercase tracking-wider transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Traveler Login
        </Link>
      </div>
    </div>
  );
}
