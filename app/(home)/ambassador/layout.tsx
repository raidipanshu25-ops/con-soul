"use client";

import { useSession } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import Header from "@/frontend/components/layout/Header";
import Footer from "@/frontend/components/layout/Footer";
import {
  LayoutDashboard,
  Users,
  Megaphone,
  Wallet,
  Trophy,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/frontend/components/ui/button";

const ambassadorNavItems = [
  { label: "Overview", href: "/ambassador", icon: LayoutDashboard },
  { label: "Referrals", href: "/ambassador/referrals", icon: Users },
  { label: "Marketing Kit", href: "/ambassador/toolkit", icon: Megaphone },
  { label: "Payouts", href: "/ambassador/payouts", icon: Wallet },
  { label: "Leaderboard", href: "/ambassador/leaderboard", icon: Trophy },
];

export default function AmbassadorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [userRole, setUserRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/auth/login?callbackUrl=/ambassador");
      return;
    }

    if (status === "authenticated") {
      // Fail closed: require explicit ok response with verified ambassador/admin role
      fetch("/api/user/profile")
        .then(async (res) => {
          if (!res.ok) throw new Error("Profile lookup failed");
          const data = await res.json();
          setUserRole(data?.role || "customer");
        })
        .catch(() => {
          setUserRole("customer");
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [status, router]);

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen bg-[var(--color-canvas)] flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-amber-500 animate-spin" />
      </div>
    );
  }

  // Non-ambassadors (or failed role checks) get shown an access-required prompt matching active light/dark mode
  if (!userRole || (userRole !== "ambassador" && userRole !== "super_admin")) {
    return (
      <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] flex flex-col justify-between">
        <Header />
        <div className="container mx-auto px-4 pt-28 pb-20 max-w-lg text-center">
          <div className="bg-[var(--color-canvas-raised)] border border-[var(--color-border-subtle)] rounded-2xl p-8 shadow-sm">
            <ShieldAlert className="w-16 h-16 text-amber-600 dark:text-amber-400 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-[var(--color-ink)] mb-3">
              Ambassador Access Required
            </h1>
            <p className="text-[var(--color-ink-muted)] mb-6">
              You need to be an approved Campus Ambassador to access this portal.
              Apply from your profile or learn more about the program.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/profile">
                <Button className="bg-[var(--color-ink)] hover:opacity-90 text-[var(--color-canvas)] font-semibold w-full sm:w-auto">
                  Apply from Profile
                </Button>
              </Link>
              <Link href="/ambassadors">
                <Button
                  variant="outline"
                  className="border-[var(--color-border-subtle)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-border-subtle)]/40 w-full sm:w-auto"
                >
                  Learn About Program
                </Button>
              </Link>
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <Header />

      {/* Ambassador Portal Navigation */}
      <div className="bg-[var(--color-canvas-raised)] border-b border-[var(--color-border-subtle)] pt-20 md:pt-24">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between py-4">
            <h1 className="text-lg md:text-xl font-display font-bold text-amber-600 dark:text-amber-400">
              Ambassador Portal
            </h1>
            <span className="text-xs text-[var(--color-ink-muted)] bg-[var(--color-canvas)] border border-[var(--color-border-subtle)] rounded-full px-3 py-1">
              {session?.user?.name?.split(" ")[0] || "Ambassador"}
            </span>
          </div>

          {/* Tabs - Horizontally scrollable on mobile */}
          <div className="overflow-x-auto scrollbar-none -mb-px">
            <div className="flex gap-1 min-w-max">
              {ambassadorNavItems.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/ambassador" &&
                    pathname.startsWith(item.href));
                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                      isActive
                        ? "border-amber-500 text-amber-600 dark:text-amber-400"
                        : "border-transparent text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:border-[var(--color-border-hover)]"
                    }`}
                    style={{ fontFamily: "var(--fpr1)" }}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-4 py-8">{children}</div>

      <Footer />
    </div>
  );
}

