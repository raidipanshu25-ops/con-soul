import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/toaster";
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { JsonLd } from "@/components/seo/JsonLd";
import { GoogleAnalytics } from "@/components/seo/GoogleAnalytics";
import {
  SITE_URL,
  SITE_NAME,
  CORE_SEO_KEYWORDS,
  CONTACT_EMAIL,
  INSTAGRAM_URL,
} from "@/lib/seo";
import NextTopLoader from 'nextjs-toploader';
import localFont from 'next/font/local';
import { Inter, Montserrat, Anton } from 'next/font/google';
import Script from 'next/script';
import "./globals.css";



const primaryFont = localFont({
  src: '../public/fonts/seb-neue/SebneueRegular-eAGm.otf',
  variable: '--fpr1',
});
const primaryFontBold = localFont({
  src: '../public/fonts/seb-neue/SebneueExtrabold.otf',
  variable: '--fpr1-bold',
});
const HeadingFontBold = localFont({
  src: '../public/fonts/clear_metal.ttf',
  variable: '--heading-bold',
});
const HeartAndLove = localFont({
  src: '../public/fonts/heart.otf',
  variable: '--heart',
});

// Google Fonts — loaded via next/font (no render-blocking link tags)
const inter = Inter({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800', '900'],
  variable: '--font-inter',
  display: 'swap',
});
const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-montserrat',
  display: 'swap',
});
const anton = Anton({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-anton',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F8F6F2' },
    { media: '(prefers-color-scheme: dark)', color: '#111318' }
  ],
  colorScheme: 'light dark',
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "CONSOUL INDIA — Youth Group Travel India | Himalayas, Goa & More",
    template: "%s | CONSOUL INDIA"
  },
  description: "CONSOUL INDIA is India's pan-India youth group travel platform. Curated trips to Himalayas, Goa, Rajasthan & Kerala — starting from Bilaspur, CG. Female-safe travel verified by university & institute ID cards to exchange culture, thoughts, ideas & careers. Join 300+ young travelers.",
  applicationName: SITE_NAME,
  keywords: CORE_SEO_KEYWORDS,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: SITE_URL,
    siteName: SITE_NAME,
    title: 'CONSOUL INDIA — Youth Group Travel India',
    description: "Curated pan-India group trips to Himalayas, Goa, Rajasthan & Kerala. Female-safe & verified by university/institute ID cards to exchange culture, thoughts, ideas & careers. Join 300+ young explorers.",
    images: [{ url: '/images/og-cover.jpg', width: 1200, height: 630, alt: 'CONSOUL INDIA — Pan-India Youth Group Travel & Verified Campus Community' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CONSOUL INDIA — Youth Group Travel India',
    description: 'Female-safe pan-India group trips to Himalayas, Goa, Rajasthan & Kerala — verified by university/institute ID cards for culture, idea & career exchange.',
    images: ['/images/og-cover.jpg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '16x16 32x32 48x48' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon.png', sizes: '320x320', type: 'image/png' },
      { url: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  category: 'travel',
};



export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": SITE_NAME,
    "alternateName": [
      "CONSOUL",
      "consoul",
      "consoulindia",
      "consoulindia.social",
      "consoul india",
      "consoul travel",
      "consoul india travel",
      "con-soul",
      "con-soul.in"
    ],
    "url": SITE_URL,
    "logo": {
      "@type": "ImageObject",
      "url": `${SITE_URL}/images/logo.png`,
      "width": 320,
      "height": 320,
    },
    "description": "India's pan-India youth group travel platform. Curated group trips to Himalayas, Goa, Rajasthan and Kerala for 300+ young explorers, starting from Bilaspur, Chhattisgarh — built as a female-safe community verified via university/institute ID cards for cultural, thought, idea & career exchange.",
    "foundingLocation": { "@type": "Place", "name": "Bilaspur, Chhattisgarh, India" },
    "areaServed": { "@type": "Country", "name": "India" },
    "knowsAbout": [
      "Group Travel",
      "Youth Travel",
      "Pan-India Travel",
      "Institute Travel",
      "Himalayan Trips",
      "Beach Travel",
      "Cultural Exchange",
      "Idea & Career Exchange",
      "Female-Safe Group Travel",
      "Verified University & Institute ID Onboarding",
      "Adventure Tourism"
    ],
    "sameAs": [INSTAGRAM_URL],
    "contactPoint": {
      "@type": "ContactPoint",
      "email": CONTACT_EMAIL,
      "contactType": "customer service",
      "areaServed": "IN",
      "availableLanguage": ["English","Hindi"]
    }
  };

  const travelAgencyJsonLd = {
    "@context": "https://schema.org",
    "@type": "TravelAgency",
    "name": SITE_NAME,
    "alternateName": ["CONSOUL", "consoulindia.social", "CONSOUL Group Travel"],
    "url": SITE_URL,
    "logo": `${SITE_URL}/images/logo.png`,
    "email": CONTACT_EMAIL,
    "image": `${SITE_URL}/images/og-cover.jpg`,
    "description": "India's pan-India youth group travel platform. Starting from Bilaspur, Chhattisgarh — female-safe expeditions verified via university & institute ID cards for culture, idea & career exchange.",
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "Bilaspur",
      "addressRegion": "Chhattisgarh",
      "addressCountry": "IN"
    },
    "priceRange": "₹₹",
    "aggregateRating": {
      "@type": "AggregateRating",
      "ratingValue": "4.9",
      "reviewCount": "300",
      "bestRating": "5"
    },
    "sameAs": [INSTAGRAM_URL]
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Preconnect to external domains */}
        <link rel="preconnect" href="https://www.google-analytics.com" />

        {/* Manifest and PWA */}
        <link rel="manifest" href="/site.webmanifest" />
        <meta name="msapplication-TileColor" content="#0A0A0A" />
        <meta name="format-detection" content="telephone=no" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />

        {/* Structured Data - Organization */}
        <JsonLd data={organizationJsonLd} />
        
        {/* Structured Data - TravelAgency */}
        <JsonLd data={travelAgencyJsonLd} />

        {/* Google Analytics */}
        <GoogleAnalytics />
      </head>
      <body className={`${primaryFont.variable} ${HeartAndLove.variable} ${HeadingFontBold.variable} ${primaryFontBold.variable} ${inter.variable} ${montserrat.variable} ${anton.variable} antialiased`}>
        <NextTopLoader showSpinner={false} />

        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 bg-black text-white dark:bg-white dark:text-black px-4 py-2 rounded-md z-50">
          Skip to main content
        </a>

        <ThemeProvider attribute="class" defaultTheme="light" themes={["light", "dark"]} enableSystem={false}>
          <div id="main-content">
            {children}
          </div>
          <Toaster />
        </ThemeProvider>
        {/* Analytics */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
