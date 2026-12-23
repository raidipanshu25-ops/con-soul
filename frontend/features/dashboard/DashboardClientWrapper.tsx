"use client";
import { SignedIn, SignedOut, useUser } from "@clerk/nextjs";
import { Suspense, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/frontend/hooks/use-toast";
import { DashboardSidebar } from "@/frontend/components/dashboard/sidebar/DashboardSidebar";
import CustomSignInForm from "@/frontend/components/auth/CustomSignInForm";
import { ClerkLoadErrorNotice } from "@/frontend/components/auth/ClerkLoadErrorNotice";

export function DashboardClientWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isLoaded, isSignedIn, user } = useUser();
  const router = useRouter();
  const [loadTimedOut, setLoadTimedOut] = useState(false);

  useEffect(() => {
    if (isLoaded) {
      setLoadTimedOut(false);
      if (isSignedIn && !user) {
        toast({
          title: "Authentication Error",
          description: "Something went wrong. Please try again.",
          variant: "destructive",
        });
        router.replace("/");
      }
      return;
    }
    const timer = setTimeout(() => setLoadTimedOut(true), 4500);
    return () => clearTimeout(timer);
  }, [isLoaded, isSignedIn, user, router]);

  if (!isLoaded) {
    return (
      <div className="dark min-h-screen flex items-center justify-center bg-black text-foreground px-4">
        {loadTimedOut ? (
          <ClerkLoadErrorNotice />
        ) : (
          <div className="text-center">
            <div className="w-10 h-10 border-4 border-white/10 border-t-amber-500 rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-zinc-400">Loading dashboard...</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <SignedIn>
        <div className="dark min-h-screen bg-black text-foreground">
          <DashboardSidebar />
          <main className="lg:ml-[260px] min-h-screen">
            <div className="p-4 md:p-6 lg:p-8">
              {children}
            </div>
          </main>
        </div>
      </SignedIn>
      <SignedOut>
        <div className="dark min-h-screen flex items-center justify-center bg-black text-foreground">
          <Suspense fallback={<div className="text-sm text-zinc-400">Loading sign in...</div>}>
            <CustomSignInForm />
          </Suspense>
        </div>
      </SignedOut>
    </>
  );
}
