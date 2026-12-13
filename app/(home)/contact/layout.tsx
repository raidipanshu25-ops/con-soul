import { Metadata } from 'next';
import { JsonLd } from '@/components/seo/JsonLd';
import { CORE_SEO_KEYWORDS, CONTACT_EMAIL, SITE_NAME, SITE_URL, canonicalUrl } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Contact Us — Group Travel & Institute Trip Inquiries',
  description: 'Get in touch with CONSOUL INDIA (consoulindia.social) for group travel, youth travel & institute college tour inquiries, bookings, and support. Based in Bilaspur, Chhattisgarh.',
  keywords: [
    ...CORE_SEO_KEYWORDS,
    'contact CONSOUL INDIA',
    'book institute tour India',
    'college group trip inquiry',
  ],
  openGraph: {
    title: 'Contact CONSOUL INDIA — Group Travel, Youth & Institute Trips',
    description: 'Get in touch for youth group travel, college & institute trip inquiries, bookings, and support.',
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
