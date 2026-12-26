import { Metadata } from 'next';
import Link from 'next/link';
import Header from '@/frontend/components/layout/Header';
import Footer from '@/frontend/components/layout/Footer';
import { Star, Calendar, Users, MapPin, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardFooter, CardHeader } from '@/frontend/components/ui/card';
import BottomTabBar from '@/frontend/components/layout/BottomTabBar';
import { db } from '@/backend/config/firebase';

import { JsonLd } from '@/frontend/components/seo/JsonLd';
import { CORE_SEO_KEYWORDS, SITE_NAME, SITE_URL, canonicalUrl } from '@/frontend/lib/seo';

export const metadata: Metadata = {
    title: 'Past Trips & Traveler Reviews',
    description: 'Browse completed CONSOUL INDIA group trips across India and read verified reviews from young travelers on safety, community, and itineraries.',
    keywords: [
        ...CORE_SEO_KEYWORDS,
        'consoul reviews',
        'consoul past trips',
        'female safe group trip reviews India',
        'verified college student travel reviews',
    ],
    openGraph: {
        title: 'Past Trips & Traveler Reviews | CONSOUL INDIA',
        description: 'Completed youth group trips across India with verified traveler reviews on safety, itineraries, and community.',
        url: canonicalUrl('/past-trips'),
        siteName: SITE_NAME,
        type: 'website',
        images: [{ url: '/images/og-cover.jpg', width: 1200, height: 630, alt: 'CONSOUL INDIA Past Trips & Reviews' }],
    },
    alternates: {
        canonical: canonicalUrl('/past-trips'),
    },
};

// Force dynamic rendering so completed trips show up immediately after status change
export const dynamic = 'force-dynamic';

interface Trip {
    id: string;
    slug?: string;
    title: string;
    destination: string;
    category: string;
    description: string;
    images: { url: string }[];
    endDate: string;
    duration?: string;
    maxParticipants: number;
    currentParticipants?: number;
    rating?: number;
    reviewCount?: number;
}

const getCategoryBadgeClass = (category?: string) => {
    const cat = (category || "").toLowerCase();
    if (cat.includes("mountain")) return "bg-amber-500/20 text-amber-300 border-amber-500/30";
    if (cat.includes("trek")) return "bg-emerald-500/20 text-emerald-300 border-emerald-500/30";
    if (cat.includes("beach")) return "bg-cyan-500/20 text-cyan-300 border-cyan-500/30";
    if (cat.includes("cultur")) return "bg-rose-500/20 text-rose-300 border-rose-500/30";
    if (cat.includes("weekend")) return "bg-violet-500/20 text-violet-300 border-violet-500/30";
    return "bg-amber-500/20 text-amber-300 border-amber-500/30";
};

async function getPastTrips(): Promise<Trip[]> {
    try {
        // Query trips and approved reviews directly in parallel so real review counts always display
        const [snapshot, reviewsSnapshot] = await Promise.all([
            db.collection('trips')
                .where('status', '==', 'completed')
                .orderBy('createdAt', 'desc')
                .limit(50)
                .get(),
            db.collection('reviews')
                .where('status', '==', 'approved')
                .get(),
        ]);

        const reviewsByTrip: Record<string, { count: number; totalRating: number }> = {};
        reviewsSnapshot.docs.forEach((revDoc) => {
            const rev = revDoc.data();
            const tId = rev.tripId;
            if (!tId) return;
            if (!reviewsByTrip[tId]) {
                reviewsByTrip[tId] = { count: 0, totalRating: 0 };
            }
            reviewsByTrip[tId].count += 1;
            reviewsByTrip[tId].totalRating += Number(rev.rating || 5);
        });

        return snapshot.docs.map((doc) => {
            const data = doc.data();
            const statsById = reviewsByTrip[doc.id];
            const statsBySlug = data.slug ? reviewsByTrip[data.slug] : undefined;
            const totalCount = (statsById?.count || 0) + (statsBySlug?.count || 0);
            const totalRating = (statsById?.totalRating || 0) + (statsBySlug?.totalRating || 0);
            const computedRating = totalCount > 0 ? totalRating / totalCount : (data.rating || 0);
            const computedCount = totalCount > 0 ? totalCount : (data.reviewCount || 0);

            return {
                id: doc.id,
                slug: data.slug || '',
                title: data.title || '',
                destination: data.destination || '',
                category: data.category || '',
                description: data.description || '',
                images: data.images || [],
                endDate: data.endDate || '',
                duration: data.duration || '',
                maxParticipants: data.maxParticipants || 0,
                currentParticipants: data.currentParticipants || 0,
                rating: computedRating,
                reviewCount: computedCount,
            };
        });
    } catch (error) {
        console.error('Error fetching past trips:', error);
        return [];
    }
}

export default async function PastTripsPage() {
    const pastTrips = await getPastTrips();

    const breadcrumbJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Past Trips', item: canonicalUrl('/past-trips') },
        ],
    };

    return (
        <div className="min-h-screen bg-background text-foreground pb-16 md:pb-0">
            <JsonLd data={breadcrumbJsonLd} />
            <Header />

            {/* Hero Section */}
            <div className="text-foreground py-4">
                <div className="container mx-auto px-4 pt-3 md:pt-20">
                    <div className="max-w-3xl">
                        <h1 className="text-4xl md:text-5xl pl-20 sm:pl-0 lg:text-6xl font-display font-bold mb-6">
                            Past Trips
                        </h1>
                        <p className="text-lg text-muted-foreground">
                            Explore our completed journeys and read reviews from travelers who have experienced unforgettable adventures with us.
                        </p>
                    </div>
                </div>
            </div>

            {/* Trips Grid */}
            <div className="container mx-auto px-4 pb-8">
                {pastTrips.length === 0 ? (
                    <div className="text-center py-20">
                        <p className="text-muted-foreground text-lg">No completed trips available at the moment.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {pastTrips.map((trip) => (
                            <Card key={trip.id} className="overflow-hidden border-border bg-card shadow-lg hover:shadow-foreground/5 transition-shadow group">
                                {/* Trip Image */}
                                <div className="relative h-64 overflow-hidden">
                                    {trip.images && trip.images.length > 0 ? (
                                        <img
                                            src={trip.images[0].url}
                                            alt={trip.title}
                                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                                        />
                                    ) : (
                                        <div className="h-full w-full bg-gradient-to-br from-muted to-card" />
                                    )}
                                    <div className="absolute top-4 right-4 px-3 py-1 bg-black/60 backdrop-blur-md text-white text-xs font-semibold rounded-full flex items-center gap-1 border border-white/20">
                                        <span className="w-1.5 h-1.5 bg-green-400 rounded-full"></span>
                                        Completed
                                    </div>
                                    <div className="absolute top-4 left-4 px-3 py-1 bg-black/60 backdrop-blur-md text-white text-xs font-semibold rounded-full border border-white/20">
                                        {trip.category}
                                    </div>
                                </div>

                                <CardHeader className="pb-3">
                                    <h3 className="text-xl font-bold text-foreground line-clamp-2 group-hover:text-orange-700 dark:group-hover:text-orange-400 transition-colors">
                                        {trip.title}
                                    </h3>
                                    <p className="text-sm text-muted-foreground line-clamp-2 mt-2">
                                        {trip.description}
                                    </p>
                                </CardHeader>

                                <CardContent className="pb-3">
                                    {/* Rating & Reviews Count */}
                                    {trip.reviewCount !== undefined && trip.reviewCount > 0 ? (
                                        <div className="flex items-center gap-2 mb-4">
                                            <div className="flex items-center gap-1">
                                                {[...Array(5)].map((_, i) => (
                                                    <Star
                                                        key={i}
                                                        className={`w-4 h-4 ${i < Math.round(trip.rating || 5)
                                                            ? 'fill-amber-400 text-amber-400'
                                                            : 'fill-muted text-muted'
                                                            }`}
                                                    />
                                                ))}
                                            </div>
                                            <span className="text-sm font-semibold text-foreground">{(trip.rating || 5).toFixed(1)}</span>
                                            <span className="text-sm text-muted-foreground">
                                                ({trip.reviewCount} {trip.reviewCount === 1 ? 'review' : 'reviews'})
                                            </span>
                                        </div>
                                    ) : (
                                        <p className="text-xs text-muted-foreground mb-4">Be the first traveler to leave a review</p>
                                    )}

                                    {/* Trip Info */}
                                    <div className="space-y-2 text-sm text-muted-foreground">
                                        <div className="flex items-center gap-2">
                                            <MapPin className="w-4 h-4 text-foreground" />
                                            <span>{trip.destination}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Calendar className="w-4 h-4 text-foreground" />
                                            <span>
                                                Completed: {new Date(trip.endDate).toLocaleDateString('en-US', {
                                                    year: 'numeric',
                                                    month: 'short',
                                                    day: 'numeric',
                                                    timeZone: 'Asia/Kolkata',
                                                })}
                                            </span>
                                        </div>
                                        {trip.duration && (
                                            <div className="flex items-center gap-2">
                                                <Calendar className="w-4 h-4 text-foreground" />
                                                <span>{trip.duration}</span>
                                            </div>
                                        )}

                                    </div>
                                </CardContent>

                                <CardFooter className='flex justify-center p-[1.5rem]'>
                                    <Link href={`/past-trips/${trip.slug || trip.id}`} className="w-full">
                                        <button className="w-full bg-orange-600 hover:bg-orange-700 text-white font-semibold py-3 px-6 rounded-xl transition-colors flex items-center justify-center gap-2 group shadow-sm cursor-pointer">
                                            {trip.reviewCount && trip.reviewCount > 0
                                                ? `View Trip & ${trip.reviewCount} Review${trip.reviewCount === 1 ? '' : 's'}`
                                                : 'View Details & Reviews'}
                                            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                                        </button>
                                    </Link>
                                </CardFooter>
                            </Card>
                        ))}
                    </div>
                )}

                <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
                    <Link
                        href="/upcoming-trips"
                        className="inline-flex items-center gap-2 rounded-full bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs uppercase tracking-wider px-6 py-3 transition-colors"
                    >
                        Explore Upcoming Trips
                        <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                        href="/"
                        className="inline-flex items-center gap-2 rounded-full border border-border text-foreground font-bold text-xs uppercase tracking-wider px-6 py-3 hover:bg-foreground/5 transition-colors"
                    >
                        Back to Home
                    </Link>
                </div>
            </div>
            <BottomTabBar />

            <Footer />
        </div>
    );
}
