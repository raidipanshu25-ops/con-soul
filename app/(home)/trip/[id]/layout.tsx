import { Metadata } from 'next';
import { db } from '@/config/firebase';
import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_NAME, SITE_URL, canonicalUrl } from '@/lib/seo';

type Props = {
  params: Promise<{ id: string }>;
  children: React.ReactNode;
};

async function findTripDoc(idOrSlug: string) {
  let tripDoc = await db.collection('trips').doc(idOrSlug).get();
  if (!tripDoc.exists) {
    const slugSnap = await db.collection('trips').where('slug', '==', idOrSlug).limit(1).get();
    if (!slugSnap.empty) tripDoc = slugSnap.docs[0];
  }
  if (!tripDoc.exists) {
    const aliasSnap = await db.collection('trips').where('aliases', 'array-contains', idOrSlug).limit(1).get();
    if (!aliasSnap.empty) tripDoc = aliasSnap.docs[0];
  }
  return tripDoc;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;

  let title = 'Group Expedition Itinerary';
  let description = 'Explore this curated group travel, youth travel & institute trip by CONSOUL INDIA.';
  let image = '/images/og-cover.jpg';
  let canonicalPath = `/trip/${id}`;
  let destination = 'India';

  try {
    const tripDoc = await findTripDoc(id);
    if (tripDoc.exists) {
      const data = tripDoc.data();
      title = data?.title || title;
      destination = data?.destination || destination;
      canonicalPath = `/trip/${data?.slug || tripDoc.id}`;
      const cleanDesc = (data?.description || '').replace(/\s+/g, ' ').trim();
      description = cleanDesc
        ? `${cleanDesc.slice(0, 152)}${cleanDesc.length > 152 ? '...' : ''}`
        : `Join ${title} to ${destination} — curated youth & institute group travel by CONSOUL INDIA (${data?.duration || 'Multi-day'}).`;
      image = data?.coverImage || data?.images?.[0]?.url || image;
    }
  } catch (e) {
    // fallback to defaults
  }

  const fullUrl = canonicalUrl(canonicalPath);

  return {
    title: `${title} — Group Trip Itinerary`,
    description,
    keywords: [
      title,
      destination,
      'CONSOUL',
      'CONSOUL INDIA',
      'pan India travel',
      'group travel India',
      'youth travel India',
      'institute travel India',
      'safe travel for female travelers',
      'verified institute ID card travel',
      'cultural and career exchange travel',
      `${destination} group trip`,
      `${destination} youth trip`,
    ],
    openGraph: {
      title: `${title} | CONSOUL INDIA`,
      description,
      type: 'article',
      url: fullUrl,
      siteName: SITE_NAME,
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | CONSOUL INDIA`,
      description,
      images: [image],
    },
    alternates: {
      canonical: fullUrl,
    },
  };
}

export default async function TripLayout({
  params,
  children,
}: {
  params: Promise<{ id: string }>;
  children: React.ReactNode;
}) {
  const { id } = await params;

  let tripJsonLd = null;
  let breadcrumbJsonLd = null;
  try {
    const tripDoc = await findTripDoc(id);
    if (tripDoc.exists) {
      const data = tripDoc.data();
      const canonicalPath = `/trip/${data?.slug || tripDoc.id}`;
      const tripUrl = canonicalUrl(canonicalPath);

      tripJsonLd = {
        "@context": "https://schema.org",
        "@type": "TouristTrip",
        "name": data?.title,
        "description": data?.description,
        "touristType": ["Youth Group Travelers", "Verified University & Institute Students", "Female-Safe Group Travelers", "Cultural & Idea Exchange Explorers"],
        "image": data?.images?.map((img: any) => img.url) || [],
        "url": tripUrl,
        "provider": {
          "@type": "TravelAgency",
          "name": SITE_NAME,
          "url": SITE_URL,
        },
        ...(data?.startDate && {
          "itinerary": {
            "@type": "ItemList",
            "name": `${data.title} Itinerary`,
          },
        }),
        ...(data?.price && {
          "offers": {
            "@type": "Offer",
            "price": data.price,
            "priceCurrency": "INR",
            "availability": data?.status === 'published'
              ? "https://schema.org/InStock"
              : "https://schema.org/SoldOut",
            "url": tripUrl,
            "validFrom": data?.createdAt || new Date().toISOString(),
          },
        }),
      };

      breadcrumbJsonLd = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Home", "item": SITE_URL },
          { "@type": "ListItem", "position": 2, "name": "Trips", "item": canonicalUrl('/trips') },
          { "@type": "ListItem", "position": 3, "name": data?.title || 'Trip', "item": tripUrl },
        ],
      };
    }
  } catch (e) {
    // fallback silently
  }

  return (
    <>
      {tripJsonLd && <JsonLd data={tripJsonLd} />}
      {breadcrumbJsonLd && <JsonLd data={breadcrumbJsonLd} />}
      {children}
    </>
  );
}
