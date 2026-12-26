import { Metadata } from 'next';
import { db } from '@/backend/config/firebase';
import { JsonLd } from '@/frontend/components/seo/JsonLd';
import { SITE_NAME, SITE_URL, canonicalUrl } from '@/frontend/lib/seo';

type Props = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;

  let title = 'Past Trip Details & Reviews';
  let description = 'Explore this completed youth & institute group trip by CONSOUL INDIA and read verified reviews from travelers.';
  let image = '/images/og-cover.jpg';
  let canonicalSegment = id;
  let destination = 'India';

  try {
    let tripDoc = await db.collection('trips').doc(id).get();

    if (!tripDoc.exists) {
      const slugQuery = await db.collection('trips')
        .where('slug', '==', id)
        .limit(1)
        .get();
      if (!slugQuery.empty) {
        tripDoc = slugQuery.docs[0];
      }
    }

    if (!tripDoc.exists) {
      const aliasQuery = await db.collection('trips')
        .where('aliases', 'array-contains', id)
        .limit(1)
        .get();
      if (!aliasQuery.empty) {
        tripDoc = aliasQuery.docs[0];
      }
    }

    if (tripDoc.exists) {
      const data = tripDoc.data();
      title = data?.title || title;
      destination = data?.destination || destination;
      canonicalSegment = data?.slug || tripDoc.id;
      const cleanDesc = (data?.description || '').replace(/\s+/g, ' ').trim();
      description = cleanDesc
        ? `${cleanDesc.slice(0, 152)}${cleanDesc.length > 152 ? '...' : ''}`
        : `Relive ${title} to ${destination} — a completed youth & institute group trip by CONSOUL INDIA. Read verified traveler reviews.`;
      image = data?.coverImage || data?.images?.[0]?.url || image;
    }
  } catch (e) {
    // fallback to defaults
  }

  const pageUrl = canonicalUrl(`/past-trips/${canonicalSegment}`);

  return {
    title: `${title} — Reviews & Memories`,
    description,
    keywords: [
      title,
      `${title} reviews`,
      destination,
      'CONSOUL',
      'CONSOUL INDIA',
      'pan India group travel',
      'group travel reviews',
      'youth travel reviews India',
      'institute travel India',
      'safe travel for female travelers',
      'verified institute ID card travel',
      'cultural and career exchange travel',
    ],
    openGraph: {
      title: `${title} — Trip Reviews | CONSOUL INDIA`,
      description,
      type: 'article',
      url: pageUrl,
      siteName: SITE_NAME,
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} — Reviews | CONSOUL INDIA`,
      description,
      images: [image],
    },
    alternates: {
      canonical: pageUrl,
    },
  };
}

export default async function PastTripLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let title = 'Past Trip Details & Reviews';
  let canonicalSegment = id;

  try {
    let tripDoc = await db.collection('trips').doc(id).get();
    if (!tripDoc.exists) {
      const slugQuery = await db.collection('trips').where('slug', '==', id).limit(1).get();
      if (!slugQuery.empty) tripDoc = slugQuery.docs[0];
    }
    if (!tripDoc.exists) {
      const aliasQuery = await db.collection('trips').where('aliases', 'array-contains', id).limit(1).get();
      if (!aliasQuery.empty) tripDoc = aliasQuery.docs[0];
    }
    if (tripDoc.exists) {
      const data = tripDoc.data();
      title = data?.title || title;
      canonicalSegment = data?.slug || tripDoc.id;
    }
  } catch {
    // Fallback to default breadcrumb title
  }

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Past Trips', item: canonicalUrl('/past-trips') },
      { '@type': 'ListItem', position: 3, name: title, item: canonicalUrl(`/past-trips/${canonicalSegment}`) },
    ],
  };

  return (
    <>
      <JsonLd data={breadcrumbJsonLd} />
      {children}
    </>
  );
}
