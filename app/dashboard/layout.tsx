import { Metadata } from "next";
import { DashboardClientWrapper } from "@/frontend/features/dashboard/DashboardClientWrapper";
import { ClerkScopedProvider } from "@/frontend/components/auth/ClerkScopedProvider";

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Dashboard - CONSOUL INDIA",
  description: "Admin dashboard for managing CONSOUL INDIA trips, bookings, and content.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkScopedProvider>
      <DashboardClientWrapper>{children}</DashboardClientWrapper>
    </ClerkScopedProvider>
  );
}
