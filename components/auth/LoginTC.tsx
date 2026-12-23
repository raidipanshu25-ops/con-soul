"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Compass,
  LogIn,
  Mountain,
  ShieldCheck,
  Users,
} from "lucide-react";
import Header from "../layout/Header";
import Footer from "../layout/Footer";
import BottomTabBar from "../layout/BottomTabBar";

interface LoginTCProps {
  title?: string;
  subtitle?: string;
}

const LoginTC = ({
  title = "Login Required",
  subtitle = "Sign in to view your upcoming expeditions, track seat updates, and manage your bookings in one place.",
}: LoginTCProps) => {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-canvas)] pb-16 md:pb-0">
      <Header />

      {/* Full-bleed Youth Travel Hero Login Section */}
      <main className="relative flex-1 min-h-[calc(100vh-4rem)] w-full flex items-center justify-center overflow-hidden px-4 pt-28 pb-16 md:pt-32 md:pb-20">
        {/* Background Himalayan Sunset Image */}
        <Image
          src="/images/hero-bg.jpg"
          alt="Himalayan mountain peaks above the clouds at sunset"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center scale-105"
        />

        {/* Atmospheric Overlays for Contrast & Warm Youth-Travel Glow */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/45 to-black/80" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(249,115,22,0.20),transparent_62%)]" />

        {/* Centered Frosted-Glass Login Card */}
        <div className="relative z-10 w-full max-w-md mx-auto">
          <div className="rounded-3xl bg-black/55 backdrop-blur-xl border border-white/15 p-7 sm:p-10 text-center shadow-[0_24px_80px_rgba(0,0,0,0.55)]">
            {/* Eyebrow Badge */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/15 border border-orange-400/35 text-orange-300 text-[10px] font-bold uppercase tracking-[0.18em] mb-6">
              <Compass className="w-3.5 h-3.5" />
              <span>CONSOUL Youth Expeditions</span>
            </div>

            {/* Icon Badge */}
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center mx-auto mb-5 shadow-lg shadow-orange-500/30">
              <LogIn className="w-8 h-8 text-white" />
            </div>

            {/* Heading (explicit white so global h2 token never turns it dark in Light Mode) */}
            <h2
              className="text-3xl sm:text-4xl font-bold tracking-tight mb-3"
              style={{ color: "#ffffff" }}
            >
              {title}
            </h2>

            <p className="text-sm sm:text-base text-white/80 leading-relaxed mb-6">
              {subtitle}
            </p>

            {/* Quick Trust Chips */}
            <div className="flex flex-wrap items-center justify-center gap-2 mb-7">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium text-white/90">
                <ShieldCheck className="w-3.5 h-3.5 text-orange-400" />
                ID Verified
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium text-white/90">
                <Users className="w-3.5 h-3.5 text-orange-400" />
                Youth Squads
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium text-white/90">
                <Mountain className="w-3.5 h-3.5 text-orange-400" />
                Curated Trips
              </span>
            </div>

            {/* Primary CTA */}
            <Link
              href="/auth/login"
              className="w-full bg-white hover:bg-white/90 text-zinc-950 font-bold py-3.5 px-6 rounded-xl transition-all inline-flex items-center justify-center gap-2 shadow-lg shadow-black/30 hover:scale-[1.01] active:scale-[0.99]"
            >
              <LogIn className="w-4 h-4" />
              <span>Login to Continue</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            {/* Secondary Links */}
            <div className="mt-5 pt-5 border-t border-white/10 space-y-2.5">
              <p className="text-xs sm:text-sm text-white/75">
                New to CONSOUL?{" "}
                <Link
                  href="/auth/register"
                  className="text-orange-400 hover:text-orange-300 font-semibold transition-colors"
                >
                  Create an account
                </Link>
              </p>
              <Link
                href="/upcoming-trips"
                className="inline-block text-xs text-white/65 hover:text-white transition-colors"
              >
                Explore Upcoming Trips &rarr;
              </Link>
            </div>
          </div>
        </div>
      </main>

      <Footer />
      <BottomTabBar />
    </div>
  );
};

export default LoginTC;
