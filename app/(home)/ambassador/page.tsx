"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  Copy,
  Share2,
  TrendingUp,
  Target,
  DollarSign,
  Users,
  Gift,
  CheckCircle,
  Loader2,
  Wallet,
} from "lucide-react";
import { Button } from "@/frontend/components/ui/button";
import { Card, CardContent, CardHeader } from "@/frontend/components/ui/card";
import { Progress } from "@/frontend/components/ui/progress";
import { toast } from "@/frontend/hooks/use-toast";

interface AmbassadorStats {
  promoCode: string;
  tier: "bronze" | "silver" | "gold";
  totalReferrals: number;
  totalEarnings: number;
  pendingEarnings: number;
  seatsFilledForFreeTripGoal: number;
}

const tierConfig = {
  bronze: {
    label: "Bronze",
    color: "text-orange-400",
    bg: "bg-orange-500/10",
    border: "border-orange-500/20",
    commission: "₹500",
  },
  silver: {
    label: "Silver",
    color: "text-slate-600 dark:text-gray-300",
    bg: "bg-slate-500/10",
    border: "border-slate-500/25",
    commission: "₹750",
  },
  gold: {
    label: "Gold",
    color: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/25",
    commission: "₹1,000 + Free Trip",
  },
};

const raisedCardStyle = {
  backgroundColor: "var(--color-canvas-raised)",
  borderColor: "var(--color-border-subtle)",
  color: "var(--color-ink)",
};

export default function AmbassadorOverviewPage() {
  const { data: session } = useSession();
  const [stats, setStats] = useState<AmbassadorStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // For now, use placeholder data. In production, fetch from API.
    setStats({
      promoCode: "AMBASSADOR-CODE",
      tier: "bronze",
      totalReferrals: 0,
      totalEarnings: 0,
      pendingEarnings: 0,
      seatsFilledForFreeTripGoal: 0,
    });
    setLoading(false);

    // TODO: Replace with actual API call
    // fetch("/api/ambassador/stats")
    //   .then(res => res.json())
    //   .then(data => { setStats(data); setLoading(false); })
    //   .catch(() => setLoading(false));
  }, []);

  const handleCopyCode = () => {
    if (stats?.promoCode) {
      navigator.clipboard.writeText(stats.promoCode);
      setCopied(true);
      toast({ title: "Copied!", description: "Promo code copied to clipboard" });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleWhatsAppShare = () => {
    const message = encodeURIComponent(
      `🎒 Hey! Book your next trip with CONSOUL and use my promo code "${stats?.promoCode}" for an exclusive discount! 🏔️\n\nBook here: https://consoulindia.social`
    );
    window.open(`https://wa.me/?text=${message}`, "_blank");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
      </div>
    );
  }

  if (!stats) return null;

  const freeTripGoal = 10;
  const goalProgress = (stats.seatsFilledForFreeTripGoal / freeTripGoal) * 100;
  const tier = tierConfig[stats.tier];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-amber-500/10 to-transparent border border-amber-500/25 rounded-2xl p-6">
        <h2 className="text-2xl font-bold text-[var(--color-ink)] mb-1">
          Welcome back, {session?.user?.name?.split(" ")[0]}! 👋
        </h2>
        <p className="text-[var(--color-ink-muted)]">
          Here&apos;s your ambassador dashboard overview.
        </p>
      </div>

      {/* Promo Code Card */}
      <Card className="border rounded-2xl shadow-sm" style={raisedCardStyle}>
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm text-[var(--color-ink-muted)] mb-1">Your Promo Code</p>
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-2xl font-bold text-amber-600 dark:text-amber-400 tracking-wider font-mono">
                  {stats.promoCode}
                </span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full ${tier.bg} ${tier.color} ${tier.border} border font-semibold`}
                >
                  {tier.label} Tier
                </span>
              </div>
              <p className="text-xs text-[var(--color-ink-faint)] mt-1">
                Commission rate: {tier.commission}/seat
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={handleCopyCode}
                variant="outline"
                size="sm"
                className="border-[var(--color-border-subtle)] bg-[var(--color-canvas)] text-[var(--color-ink)] hover:bg-[var(--color-border-subtle)]/40"
              >
                {copied ? (
                  <CheckCircle className="w-4 h-4 mr-1 text-emerald-500" />
                ) : (
                  <Copy className="w-4 h-4 mr-1" />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button
                onClick={handleWhatsAppShare}
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Share2 className="w-4 h-4 mr-1" />
                WhatsApp
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border rounded-2xl shadow-sm" style={raisedCardStyle}>
          <CardContent className="p-4 text-center">
            <Users className="w-6 h-6 text-amber-600 dark:text-amber-400 mx-auto mb-2" />
            <p className="text-2xl font-bold text-[var(--color-ink)]">{stats.totalReferrals}</p>
            <p className="text-xs text-[var(--color-ink-muted)]">Total Referrals</p>
          </CardContent>
        </Card>
        <Card className="border rounded-2xl shadow-sm" style={raisedCardStyle}>
          <CardContent className="p-4 text-center">
            <DollarSign className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
            <p className="text-2xl font-bold text-[var(--color-ink)]">₹{stats.totalEarnings.toLocaleString()}</p>
            <p className="text-xs text-[var(--color-ink-muted)]">Total Earnings</p>
          </CardContent>
        </Card>
        <Card className="border rounded-2xl shadow-sm" style={raisedCardStyle}>
          <CardContent className="p-4 text-center">
            <TrendingUp className="w-6 h-6 text-amber-600 dark:text-amber-400 mx-auto mb-2" />
            <p className="text-2xl font-bold text-[var(--color-ink)]">₹{stats.pendingEarnings.toLocaleString()}</p>
            <p className="text-xs text-[var(--color-ink-muted)]">Pending Clearance</p>
          </CardContent>
        </Card>
        <Card className="border rounded-2xl shadow-sm" style={raisedCardStyle}>
          <CardContent className="p-4 text-center">
            <Gift className="w-6 h-6 text-purple-600 dark:text-purple-400 mx-auto mb-2" />
            <p className="text-2xl font-bold text-[var(--color-ink)]">
              {stats.seatsFilledForFreeTripGoal}/{freeTripGoal}
            </p>
            <p className="text-xs text-[var(--color-ink-muted)]">Free Trip Goal</p>
          </CardContent>
        </Card>
      </div>

      {/* Free Trip Progress */}
      <Card className="border rounded-2xl shadow-sm" style={raisedCardStyle}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-[var(--color-ink)] flex items-center gap-2">
              <Target className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              Free Trip Goal
            </h3>
            <span className="text-sm text-[var(--color-ink-muted)]">
              {stats.seatsFilledForFreeTripGoal} of {freeTripGoal} seats
            </span>
          </div>
        </CardHeader>
        <CardContent className="pb-6">
          <Progress value={goalProgress} className="h-3 bg-[var(--color-border-subtle)]" />
          <p className="text-xs text-[var(--color-ink-faint)] mt-2">
            Fill {freeTripGoal} seats to earn a 100% free expedition! 🎉
          </p>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link href="/ambassador/referrals" className="block">
          <Card className="border rounded-2xl shadow-sm hover:opacity-95 transition-opacity cursor-pointer" style={raisedCardStyle}>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="p-3 bg-amber-500/10 rounded-xl">
                <Users className="w-6 h-6 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <h4 className="text-[var(--color-ink)] font-semibold">View Referrals</h4>
                <p className="text-xs text-[var(--color-ink-muted)]">
                  Track bookings using your code
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/ambassador/payouts" className="block">
          <Card className="border rounded-2xl shadow-sm hover:opacity-95 transition-opacity cursor-pointer" style={raisedCardStyle}>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="p-3 bg-emerald-500/10 rounded-xl">
                <Wallet className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <h4 className="text-[var(--color-ink)] font-semibold">Request Payout</h4>
                <p className="text-xs text-[var(--color-ink-muted)]">
                  Withdraw earnings via UPI
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}

