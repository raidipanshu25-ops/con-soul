import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Book Trip",
  robots: { index: false, follow: false },
};

export default function TripJoinLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
