import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/toaster";
import { ClerkProvider } from "@clerk/nextjs";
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
    default: "CONSOUL INDIA | Pan-India Group Travel, Youth & Verified Institute Community",
    template: "%s | CONSOUL INDIA"
  },
  description: "CONSOUL (CONSOUL INDIA) is a pan-India group travel, youth travel & verified institute community — built as a safe space for female & student travelers (verified by university/institute ID cards) to exchange culture, thoughts, ideas & careers across India.",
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
    title: 'CONSOUL INDIA — Pan-India Group Travel, Youth Travel & Verified Institute Community',
    description: "More than trips: a female-safe pan-India youth community verified via university & institute ID cards to explore India and exchange culture, thoughts, ideas & careers.",
    images: [{ url: '/images/og-cover.jpg', width: 1200, height: 630, alt: 'CONSOUL INDIA — Safe Pan-India Group Travel & Cross-Campus Community' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CONSOUL INDIA — Pan-India Group, Youth & Institute Travel',
    description: 'Verified via university & institute ID cards: safe pan-India group travel & cross-campus community for culture, thoughts, ideas & career exchange.',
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
    icon: '/favicon.ico',
    apple: '/apple-touch-icon.png',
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
    "logo": { "@type": "ImageObject", "url": `${SITE_URL}/images/logo.png` },
    "description": "CONSOUL INDIA is a pan-India group travel, youth travel and institute community expanding nationwide—not just for trips, but as a female-safe space verified by University/Institute ID cards where students and young minds exchange culture, thoughts, ideas, and career perspectives.",
    "foundingLocation": { "@type": "Place", "name": "Bilaspur, Chhattisgarh, India" },
    "areaServed": { "@type": "Country", "name": "India" },
    "knowsAbout": [
      "Pan-India Travel",
      "Group Travel",
      "Youth Travel",
      "Institute Travel",
      "Cultural Exchange",
      "Idea & Career Exchange",
      "Female-Safe Group Travel",
      "Verified University & Institute ID Onboarding",
      "College & Campus Community Expeditions",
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
    "email": CONTACT_EMAIL,
    "image": `${SITE_URL}/images/og-cover.jpg`,
    "description": "Pan-India group travel, youth travel & verified institute travel platform organizing female-safe expeditions for university-verified travelers to explore India and exchange culture, thoughts, ideas and careers.",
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

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": SITE_NAME,
    "alternateName": ["CONSOUL", "CONSOUL INDIA", "consoulindia.social"],
    "url": SITE_URL,
    "potentialAction": {
      "@type": "SearchAction",
      "target": { "@type": "EntryPoint", "urlTemplate": `${SITE_URL}/trips?q={search_term_string}` },
      "query-input": "required name=search_term_string"
    }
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

        {/* Structured Data - Website */}
        <JsonLd data={websiteJsonLd} />

        {/* Google Analytics */}
        <GoogleAnalytics />
      </head>
      <body className={`${primaryFont.variable} ${HeartAndLove.variable} ${HeadingFontBold.variable} ${primaryFontBold.variable} ${inter.variable} ${montserrat.variable} ${anton.variable} antialiased`}>
        <NextTopLoader showSpinner={false} />

        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 bg-black text-white dark:bg-white dark:text-black px-4 py-2 rounded-md z-50">
          Skip to main content
        </a>

        <ThemeProvider attribute="class" defaultTheme="light" themes={["light", "dark"]} enableSystem={false}>
          <ClerkProvider publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || 'pk_test_Y2xlcmsuY29uLXNvdWwuaW4k'}>
            <div id="main-content">
              {children}
            </div>
          </ClerkProvider>
          <Toaster />
        </ThemeProvider>
        {/* Analytics */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
