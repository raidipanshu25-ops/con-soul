import type { Metadata } from "next";
import { ClerkScopedProvider } from "@/frontend/components/auth/ClerkScopedProvider";

export const metadata: Metadata = {
  title: "Sign In",
  robots: { index: false, follow: false },
};

// Force dynamic rendering to prevent prerendering failures when Clerk env vars are missing
export const dynamic = 'force-dynamic';

export default function SignInLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ClerkScopedProvider>{children}</ClerkScopedProvider>;
}
