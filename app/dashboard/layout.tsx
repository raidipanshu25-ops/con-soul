import { Metadata } from "next";
import { DashboardClientWrapper } from "@/frontend/features/dashboard/DashboardClientWrapper";
import { ClerkScopedProvider } from "@/frontend/components/auth/ClerkScopedProvider";

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Dashboard - CONSOUL INDIA",
  description: "dashboard for managing CONSOUL INDIA services and content",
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
