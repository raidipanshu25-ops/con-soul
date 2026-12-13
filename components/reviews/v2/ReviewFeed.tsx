'use client';

import { ReviewCard, CTACard } from './ReviewCard';
import { Backpack } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface Review {
    id: string;
    userName: string;
    rating: number;
    createdAt: string;
    tripName?: string;
    vibeTags?: string[];
    certifiedHighlight?: string;
    comment?: string;
    squadChemistry?: number;
    consoulHost?: number;
    tripVibe?: number;
    personalityBadge?: string;
    fomoScore?: string;
    honestTake?: string;
    images?: string[];
    likes?: number;
}

interface ReviewFeedProps {
    reviews: Review[];
    tripId: string;
}

export function ReviewFeed({ reviews, tripId }: ReviewFeedProps) {
    const router = useRouter();
    const hasReviews = reviews.length > 0;

    // Calculate Stats
    const totalReviews = reviews.length;
    const avgRating = totalReviews > 0 
        ? (reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews).toFixed(1) 
        : '0.0';
        
    const wouldRebookCount = reviews.filter(r => 
        r.fomoScore === 'Truly Devastated' || r.fomoScore === 'Completely Destroyed'
    ).length;
    const rebookPercentage = totalReviews > 0 
        ? Math.round((wouldRebookCount / totalReviews) * 100) 
        : 0;

    const tripsReviewed = totalReviews > 0 ? 1 : 0; // In context of a single trip page

    if (!hasReviews) {
        return (
            <div className="w-full flex flex-col items-center justify-center py-12 px-4 bg-[var(--color-canvas)] rounded-2xl border border-dashed border-border mt-4 text-center">
                <Backpack className="w-12 h-12 text-muted-foreground mb-3 opacity-60" strokeWidth={1.5} />
                <h3 className="text-lg font-bold text-foreground mb-1.5">No reviews yet for this batch</h3>
                <p className="text-sm text-muted-foreground mb-5 max-w-sm">Be the first traveler from this trip to share your memories and rating.</p>
                <Link href={`/trip/${tripId}/review`}>
                    <button className="px-6 py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-full transition-colors text-sm cursor-pointer">
                        Add Your Review →
                    </button>
                </Link>
            </div>
        );
    }

    return (
        <div className="w-full mt-12 mb-8">
            
            {/* Summary Stats Bar */}
            <div className="mx-1 md:mx-auto max-w-4xl mb-6 flex items-center justify-between bg-[var(--color-canvas)] rounded-2xl border border-border divide-x divide-border overflow-hidden shadow-sm">
                <div className="flex-1 text-center py-3 px-2">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Avg Rating</div>
                    <div className="text-lg md:text-xl font-bold text-foreground flex items-center justify-center gap-1">
                        {avgRating} <span className="text-orange-500 text-sm">★</span>
                    </div>
                </div>
                <div className="flex-1 text-center py-3 px-2">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Reviews</div>
                    <div className="text-lg md:text-xl font-bold text-foreground">{totalReviews}</div>
                </div>
                <div className="flex-1 text-center py-3 px-2">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Would Rebook</div>
                    <div className="text-lg md:text-xl font-bold text-foreground">{rebookPercentage}%</div>
                </div>
            </div>

            {/* Scroll Feed */}
            <div 
                className="flex flex-row overflow-x-auto gap-3 px-4 pb-4 snap-x snap-mandatory scroll-smooth"
                style={{ 
                    WebkitOverflowScrolling: 'touch',
                    scrollbarWidth: 'none',
                    msOverflowStyle: 'none',
                }}
            >
                <style dangerouslySetInnerHTML={{__html: `
                    ::-webkit-scrollbar { display: none; }
                `}} />
                
                {reviews.map((review, index) => (
                    <ReviewCard key={review.id} review={review} index={index} />
                ))}
                
                <CTACard onClick={() => router.push(`/trip/${tripId}/review`)} />
            </div>
            
            <div className="text-center mt-2">
                <span className="text-[11px] text-muted-foreground tracking-widest uppercase">swipe for more reviews →</span>
            </div>
        </div>
    );
}
