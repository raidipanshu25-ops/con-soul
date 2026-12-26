import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Write a Review",
  robots: { index: false, follow: false },
};

export default function TripReviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
