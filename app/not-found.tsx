import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: '404 - Page Not Found | CONSOUL INDIA',
  description: 'The page you are looking for could not be found. Return to the CONSOUL INDIA homepage to explore upcoming group trips.',
  robots: {
    index: false,
    follow: true,
  },
};

const NotFound = () => {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="max-w-2xl mx-auto text-center space-y-6">
          <div className="inline-block px-4 py-1 rounded-full bg-muted text-muted-foreground text-xs font-bold uppercase tracking-[0.2em]">
            404
          </div>
          <h1 className="text-4xl md:text-6xl font-bold text-foreground">
            Page Not Found
          </h1>
          <p className="text-lg text-muted-foreground max-w-xl mx-auto">
            Oops! The page you&apos;re looking for seems to have drifted off the trail.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/"
              className="px-6 py-3 rounded-full bg-foreground text-background font-semibold text-sm hover:opacity-90 transition-opacity"
            >
              Back to Home
            </Link>
            <Link
              href="/upcoming-trips"
              className="px-6 py-3 rounded-full border border-border text-foreground font-semibold text-sm hover:bg-muted transition-colors"
            >
              Explore Trips
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
};

export default NotFound;