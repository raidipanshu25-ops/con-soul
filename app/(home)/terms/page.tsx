import { Metadata } from 'next';
import Header from '@/frontend/components/layout/Header';
import Footer from '@/frontend/components/layout/Footer';
import { FileText, ShieldCheck, AlertCircle, Scale, Clock, Phone } from 'lucide-react';
import BottomTabBar from '@/frontend/components/layout/BottomTabBar';
import { JsonLd } from '@/frontend/components/seo/JsonLd';
import { SITE_URL, canonicalUrl } from '@/frontend/lib/seo';
import Link from 'next/link';

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "Read CONSOUL INDIA Travel's terms and conditions, booking agreements, participant guidelines, and group travel policies on consoulindia.social.",
  alternates: {
    canonical: canonicalUrl('/terms'),
  },
};

export default function TermsPage() {
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Terms & Conditions', item: canonicalUrl('/terms') },
    ],
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <JsonLd data={breadcrumbJsonLd} />
      <Header />

      <div className="container mx-auto px-4 py-16 md:py-24">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="text-center mb-16">
            <div className="inline-block px-4 py-1 bg-foreground/10 border border-foreground/20 text-foreground text-xs font-bold uppercase tracking-wider rounded-full mb-4">
              Legal Agreement
            </div>
            <h1 className="text-4xl md:text-6xl font-display font-bold text-foreground mb-6">
              Terms & Conditions
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground">
              Please read these terms carefully before booking any CONSOUL INDIA journey.
            </p>
          </div>

          {/* Main Card */}
          <div className="bg-card border border-border rounded-2xl p-8 md:p-12 space-y-12">

            {/* 1. Introduction */}
            <section>
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 bg-foreground/10 rounded-full flex items-center justify-center">
                  <Scale className="w-6 h-6 text-foreground" />
                </div>
                <h2 className="text-2xl md:text-3xl font-bold text-foreground">
                  1. Agreement to Terms
                </h2>
              </div>
              <p className="text-muted-foreground leading-relaxed text-base">
                By accessing our website (<strong className="text-foreground">consoulindia.social</strong>) or booking any trip, experience, or package with <strong className="text-foreground">CONSOUL INDIA Travel</strong>, you agree to be bound by these Terms and Conditions, our Privacy Policy, and our Cancellation & Refund Policy. If you do not agree with any part of these terms, please do not use our services or complete a booking.
              </p>
            </section>

            {/* 2. Bookings & Payments */}
            <section>
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 bg-foreground/10 rounded-full flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-foreground" />
                </div>
                <h2 className="text-2xl md:text-3xl font-bold text-foreground">
                  2. Booking & Payment Terms
                </h2>
              </div>
              <div className="space-y-4 text-muted-foreground leading-relaxed text-sm md:text-base">
                <p>
                  • <strong className="text-foreground">Registration Deposit:</strong> A spot may be reserved by paying the required advance registration fee. Your booking status will remain <span className="text-amber-400 font-semibold">Registration Confirmed</span> until full settlement.
                </p>
                <p>
                  • <strong className="text-foreground">Full Settlement:</strong> The remaining balance of the trip amount must be completed through the "My Trips" dashboard or official CONSOUL INDIA channels prior to the trip departure date.
                </p>
                <p>
                  • <strong className="text-foreground">Payment Security:</strong> Online payments are processed securely through certified payment gateways (Razorpay) with 256-bit SSL encryption. CONSOUL INDIA does not store sensitive card or banking credentials.
                </p>
              </div>
            </section>

            {/* 3. Cancellation & Refund Summary */}
            <section>
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 bg-foreground/10 rounded-full flex items-center justify-center">
                  <Clock className="w-6 h-6 text-foreground" />
                </div>
                <h2 className="text-2xl md:text-3xl font-bold text-foreground">
                  3. Cancellation & Non-Refundable Policy
                </h2>
              </div>
              <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl space-y-2 mb-4">
                <p className="text-sm md:text-base text-foreground">
                  ⚠️ <strong className="text-foreground">Cancellation &amp; Registration Refund Tiers:</strong>
                </p>
                <ul className="text-xs md:text-sm text-muted-foreground space-y-1 pl-4 list-disc">
                  <li><strong className="text-foreground">&gt; 15 Days Prior:</strong> Full balance refund / 100% credit transfer.</li>
                  <li><strong className="text-foreground">15 to 10 Days Prior:</strong> Only <strong className="text-foreground">10% of the registration fee</strong> is refundable (90% retained for vendor bookings).</li>
                  <li><strong className="text-foreground">&lt; 10 Days Prior:</strong> Registration fee is <strong className="text-red-400">100% non-refundable</strong>.</li>
                </ul>
              </div>
              <p className="text-muted-foreground text-sm">
                For complete cancellation rules, timeline details, and transfer options, please refer to our dedicated{" "}
                <Link href="/refund-policy" className="text-foreground hover:underline font-semibold">
                  Cancellation & Refund Policy →
                </Link>
              </p>
            </section>

            {/* 4. Passenger Verification & Code of Conduct */}
            <section>
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 bg-foreground/10 rounded-full flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-foreground" />
                </div>
                <h2 className="text-2xl md:text-3xl font-bold text-foreground">
                  4. Traveler Identification & Conduct
                </h2>
              </div>
              <div className="space-y-4 text-muted-foreground leading-relaxed text-sm md:text-base">
                <p>
                  • <strong className="text-foreground">Government ID:</strong> A valid government-issued ID (Aadhaar Card / Voter ID / Passport) is mandatory for all travelers for train ticket verification and resort check-ins.
                </p>
                <p>
                  • <strong className="text-foreground">Community Code of Conduct:</strong> CONSOUL INDIA creates inclusive, safe travel communities. Any harassment, abusive behavior, illegal substance possession, or disruptive conduct may result in immediate dismissal from the tour without any refund.
                </p>
                <p>
                  • <strong className="text-foreground">Health & Fitness:</strong> Travelers are responsible for ensuring they are in adequate physical health for the designated trip itinerary and difficulty rating.
                </p>
              </div>
            </section>

            {/* 5. Itinerary Adjustments & Unforeseen Delays */}
            <section>
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 bg-foreground/10 rounded-full flex items-center justify-center">
                  <FileText className="w-6 h-6 text-foreground" />
                </div>
                <h2 className="text-2xl md:text-3xl font-bold text-foreground">
                  5. Itinerary & Train Delays
                </h2>
              </div>
              <p className="text-muted-foreground leading-relaxed text-sm md:text-base">
                While we make every effort to adhere strictly to published itineraries, travel routes may be modified by the tour coordinators due to train delays, weather conditions, local authority advisories, or road blocks to prioritize passenger safety. CONSOUL INDIA is not liable for secondary expenses resulting from train or flight schedule delays beyond our reasonable control.
              </p>
            </section>

            {/* 6. Support & Contact */}
            <section className="pt-8 border-t border-border">
              <div className="flex items-center gap-3 mb-4">
                <Phone className="w-6 h-6 text-foreground" />
                <h2 className="text-2xl font-bold text-foreground">
                  Contact & Support
                </h2>
              </div>
              <p className="text-muted-foreground text-sm mb-4">
                If you have questions regarding our terms, bookings, or policies, please reach out to our team:
              </p>
              <div className="flex flex-wrap gap-4">
                <Link href="/contact">
                  <button className="bg-foreground hover:bg-foreground/80 text-background font-semibold px-6 py-2.5 rounded-xl transition-colors text-sm">
                    Contact Us
                  </button>
                </Link>
                <a
                  href="mailto:contact@consoulindia.social"
                  className="inline-flex items-center gap-2 border border-border hover:border-foreground px-6 py-2.5 rounded-xl text-foreground hover:opacity-80 transition-colors text-sm"
                >
                  contact@consoulindia.social
                </a>
              </div>
            </section>

          </div>
        </div>
      </div>

      <Footer />
      <BottomTabBar />
    </div>
  );
}
