"use client";

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import Image from "next/image";

const TAGLINE = "EVERY JOURNEY NEEDS DIRECTION";

/**
 * Cinematic intro hero — monochromatic.
 * Renders background image and primary H1 at opacity: 1 immediately on SSR
 * to eliminate LCP element render delay, then animates tagline and CTA smoothly.
 * Honors prefers-reduced-motion by jumping straight to the final phase.
 */
export function StaticHero() {
  const [phase, setPhase] = useState(1);
  const [taglineChars, setTaglineChars] = useState(0);

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase(6);
      setTaglineChars(TAGLINE.length);
      return;
    }

    const t2 = setTimeout(() => setPhase(2), 900);
    const t3 = setTimeout(() => setPhase(3), 2300);
    const t4 = setTimeout(() => setPhase(4), 3000);
    const t5 = setTimeout(() => setPhase(5), 3700);
    const t6 = setTimeout(() => setPhase(6), 5000);

    return () => { clearTimeout(t2); clearTimeout(t3); clearTimeout(t4); clearTimeout(t5); clearTimeout(t6); };
  }, []);

  // Tagline typing (phase 2 → 3)
  useEffect(() => {
    if (phase < 2 || taglineChars >= TAGLINE.length) return;

    const interval = setInterval(() => {
      setTaglineChars((prev) => {
        if (prev >= TAGLINE.length) { clearInterval(interval); return prev; }
        return prev + 1;
      });
    }, 40);

    return () => clearInterval(interval);
  }, [phase, taglineChars]);

  const scrollToTrips = () => {
    document.getElementById("trip-cards")?.scrollIntoView({ behavior: "smooth" });
  };

  const brandFading = phase >= 4;

  return (
    <section className="relative h-screen w-full overflow-hidden bg-[#111318] flex flex-col items-center justify-center select-none">
      {/* ── Background Image (immediately visible for instant LCP) ── */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/images/hero-bg.jpg"
          alt="Himalayan mountain landscape for CONSOUL INDIA youth group travel"
          fill
          sizes="100vw"
          className="object-cover"
          priority
          fetchPriority="high"
          quality={80}
        />
        {/* Lighter overlay — let the hero image breathe */}
        <div className="absolute inset-0 bg-black/40" />
        {/* Gentle bottom gradient for text legibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
      </div>

      {/* ── CONSOUL INDIA + Tagline (SSR visible at opacity: 1, fades after tagline completes) ── */}
      <div
        className="absolute inset-0 z-10 flex flex-col items-center justify-center px-4 pb-[15vh] md:pb-0"
        style={{
          opacity: brandFading ? 0 : 1,
          transition: "opacity 1200ms ease-out",
          pointerEvents: brandFading ? "none" : "auto",
        }}
      >
        {/* Accent line — white, not orange */}
        <div
          className="h-[2px] bg-white/40 mb-6 transition-all ease-out"
          style={{
            width: phase >= 2 ? "80px" : "0",
            opacity: phase >= 2 ? 1 : 0,
            transitionDuration: "900ms",
          }}
        />

        {/* CONSOUL INDIA heading — rendered immediately at opacity: 1 for 0ms LCP delay */}
        <h1
          className="text-center whitespace-nowrap uppercase font-extrabold text-white"
          style={{
            fontSize: "clamp(2rem, 7.5vw, 9rem)",
            lineHeight: 0.92,
            letterSpacing: "-0.03em",
            textShadow: "0 4px 30px rgba(0,0,0,0.8)",
          }}
        >
          CONSOUL INDIA
        </h1>

        {/* Tagline — white muted, uppercase tracking */}
        <p
          className="mt-4 font-normal uppercase"
          style={{
            fontSize: "clamp(0.6rem, 1.1vw, 0.85rem)",
            letterSpacing: "0.24em",
            minHeight: "1.5em",
            color: "rgba(255,255,255,0.60)",
            opacity: phase >= 2 ? 1 : 0,
            transition: "opacity 400ms ease-out",
          }}
        >
          {TAGLINE.slice(0, taglineChars)}
          {phase >= 2 && taglineChars < TAGLINE.length && (
            <span className="inline-block w-[2px] h-[1em] bg-white/60 ml-0.5 animate-pulse align-middle" />
          )}
        </p>
      </div>

      {/* ── "YOUR NEXT ADVENTURE AWAITS" — appears AFTER CONSOUL vanishes ── */}
      <div
        className="relative z-10 flex flex-col items-center justify-center text-center px-4 pb-[15vh] md:pb-0"
        style={{
          opacity: phase >= 5 ? 1 : 0,
          transition: "opacity 600ms ease-out",
          pointerEvents: phase >= 5 ? "auto" : "none",
        }}
      >
        <h2
          className="font-black uppercase tracking-tight"
          style={{
            fontSize: "clamp(2.5rem, 7.5vw, 6.5rem)",
            lineHeight: 0.95,
            color: "#ffffff",
            textShadow: "0 4px 30px rgba(0,0,0,0.6)",
          }}
        >
          YOUR NEXT
        </h2>
        <h2
          className="font-black uppercase tracking-tight mt-1 md:mt-2"
          style={{
            fontSize: "clamp(2.5rem, 7.5vw, 6.5rem)",
            lineHeight: 0.95,
            color: "transparent",
            WebkitTextStroke: "1.5px rgba(255, 255, 255, 0.9)",
            textShadow: "0 4px 30px rgba(0,0,0,0.4)",
          }}
        >
          ADVENTURE AWAITS
        </h2>

        {/* Explore Trips CTA Button */}
        <button
          onClick={scrollToTrips}
          className="mt-8 md:mt-10 px-8 py-3.5 bg-white hover:bg-white/90 text-black font-bold text-xs md:text-sm tracking-widest uppercase rounded-full shadow-2xl transition-all duration-300 hover:scale-105 active:scale-95 flex items-center gap-2 cursor-pointer"
        >
          Explore Trips &rarr;
        </button>
      </div>

      {/* ── Scroll Indicator ── */}
      <button
        onClick={scrollToTrips}
        className={`absolute bottom-10 sm:bottom-14 z-20 text-white/60 hover:text-white transition-all duration-700 focus:outline-none ${
          phase >= 6 ? "opacity-100 animate-bounce" : "opacity-0 pointer-events-none"
        }`}
        aria-label="Scroll to trips"
      >
        <ChevronDown className="w-8 h-8 md:w-10 md:h-10" />
      </button>
    </section>
  );
}
