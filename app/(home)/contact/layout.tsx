import { Metadata } from 'next';
import { JsonLd } from '@/frontend/components/seo/JsonLd';
import { CORE_SEO_KEYWORDS, CONTACT_EMAIL, SITE_NAME, SITE_URL, canonicalUrl } from '@/frontend/lib/seo';

export const metadata: Metadata = {
  title: 'Contact Us — CONSOUL INDIA Travel',
  description: 'Get in touch with CONSOUL INDIA (consoulindia.social) for pan-India group trip inquiries, university ID verification support, bookings, and campus queries. Based in Bilaspur, Chhattisgarh.',
  keywords: [
    ...CORE_SEO_KEYWORDS,
    'contact CONSOUL INDIA',
    'book institute tour India',
    'college group trip inquiry',
  ],
  openGraph: {
    title: 'Contact CONSOUL INDIA — Youth Group Travel India',
    description: 'Get in touch for pan-India group trip inquiries, bookings, and support.',
    url: canonicalUrl('/contact'),
    siteName: SITE_NAME,
    images: [{ url: '/images/og-cover.jpg', width: 1200, height: 630, alt: 'Contact CONSOUL INDIA' }],
  },
  alternates: {
    canonical: canonicalUrl('/contact'),
  },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  const contactJsonLd = {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    "name": "Contact CONSOUL INDIA Travel",
    "url": canonicalUrl('/contact'),
    "description": "Get in touch with CONSOUL INDIA for group travel, youth travel and institute trip inquiries.",
    "mainEntity": {
      "@type": "TravelAgency",
      "name": SITE_NAME,
      "email": CONTACT_EMAIL,
      "url": SITE_URL,
      "address": {
        "@type": "PostalAddress",
        "addressLocality": "Bilaspur",
        "addressRegion": "Chhattisgarh",
        "addressCountry": "IN"
      }
    }
  };

  return (
    <>
      <JsonLd data={contactJsonLd} />
      {children}
    </>
  );
}
