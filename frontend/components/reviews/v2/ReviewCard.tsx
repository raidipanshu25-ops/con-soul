'use client';

import { useState } from 'react';
import { Star, Heart, Eye } from 'lucide-react';
import { Dialog, DialogContent } from "@/frontend/components/ui/dialog";

interface ReviewProps {
    review: {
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
    };
    index: number;
}

const ACCENT_COLORS = [
    { base: '#9333EA', grad: 'from-[#1e0533] via-[#3b0764] to-[#160428]' }, // Purple
    { base: '#DB2777', grad: 'from-[#3f0618] via-[#7f1d1d] to-[#3f0618]' }, // Pink
    { base: '#059669', grad: 'from-[#022c22] via-[#064e3b] to-[#022c22]' }, // Emerald
    { base: '#2563EB', grad: 'from-[#0c1a3a] via-[#1e3a5f] to-[#0c1a3a]' }, // Blue
    { base: '#EA580C', grad: 'from-[#2a1200] via-[#4a2000] to-[#2a1200]' }, // Orange
];

export function ReviewCard({ review, index }: ReviewProps) {
    const accent = ACCENT_COLORS[index % ACCENT_COLORS.length];
    const [likes, setLikes] = useState(review.likes || 0);
    const [liked, setLiked] = useState(false);
    const [showHonestTake, setShowHonestTake] = useState(false);
    
    // Lightbox state
    const [lightboxOpen, setLightboxOpen] = useState(false);
    const [lightboxIndex, setLightboxIndex] = useState(0);

    const handleLike = () => {
        if (!liked) {
            setLikes(prev => prev + 1);
            setLiked(true);
            // Optional: call API to persist like
        } else {
            setLikes(prev => prev - 1);
            setLiked(false);
        }
    };

    const formatDate = (isoString: string) => {
        if (!isoString) return '';
        const date = new Date(isoString);
        return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' }).replace(/ /g, ' ');
    };

    const initials = review.userName
        ? review.userName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
        : '??';

    const renderBar = (label: string, value?: number) => {
        if (value === undefined || value <= 0) return null;
        const percentage = (value / 5.0) * 100;
        
        return (
            <div className="flex items-center justify-between text-sm mb-2">
                <span className="text-foreground/80 w-32 shrink-0">{label}</span>
                <div className="flex-1 mx-3 h-2 bg-muted rounded-full overflow-hidden">
                    <div 
                        className="h-full rounded-full transition-all duration-1000" 
                        style={{ width: `${percentage}%`, backgroundColor: accent.base }}
                    />
                </div>
                <span className="font-bold text-foreground shrink-0 w-6 text-right">{value.toFixed(1)}</span>
            </div>
        );
    };

    return (
        <div className="w-[264px] shrink-0 snap-start flex flex-col rounded-2xl overflow-hidden bg-card border border-border">
            
            {/* Header */}
            <div className={`p-4 bg-gradient-to-br ${accent.grad} relative`}>
                <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                        <div 
                            className="w-10 h-10 rounded-full flex items-center justify-center border-[2px] font-bold text-sm shrink-0 text-white"
                            style={{ 
                                borderColor: accent.base, 
                                backgroundColor: `${accent.base}4D`,
                            }}
                        >
                            {initials}
                        </div>
                        <div className="min-w-0">
                            <h3 className="font-bold text-white leading-tight line-clamp-1">{review.userName}</h3>
                            <p className="text-xs text-white/75 line-clamp-1">{review.tripName || 'Verified Traveler'}</p>
                        </div>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                        <div className="flex">
                            {[...Array(5)].map((_, i) => (
                                <Star 
                                    key={i} 
                                    className={`w-3.5 h-3.5 ${i < review.rating ? 'fill-yellow-400 text-yellow-400' : 'text-white/25'}`} 
                                />
                            ))}
                        </div>
                        <span className="text-[10px] text-white/65 mt-1 block">{formatDate(review.createdAt)}</span>
                    </div>
                </div>
            </div>

            {/* Body */}
            <div className="p-4 flex flex-col gap-4 flex-1">
                
                {/* Vibe Tags */}
                {review.vibeTags && review.vibeTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                        {review.vibeTags.map(tag => (
                            <span 
                                key={tag} 
                                className="text-[10px] font-bold px-2 py-0.5 rounded border"
                                style={{
                                    backgroundColor: `${accent.base}1A`, // 10% opacity
                                    borderColor: `${accent.base}4D`, // 30% opacity
                                    color: accent.base
                                }}
                            >
                                {tag}
                            </span>
                        ))}
                    </div>
                )}

                {/* Certified Highlight or Review Comment */}
                {(review.certifiedHighlight || review.comment) && (
                    <div className="bg-muted p-3 rounded-r-lg border-l-2" style={{ borderColor: accent.base }}>
                        <span className="text-[9px] uppercase font-semibold text-muted-foreground tracking-wider block mb-1">
                            {review.certifiedHighlight ? 'Certified Highlight' : 'Traveler Review'}
                        </span>
                        <p className="text-sm text-foreground italic leading-snug">
                            &ldquo;{review.certifiedHighlight || review.comment}&rdquo;
                        </p>
                        {review.certifiedHighlight && review.comment && review.comment.trim() !== review.certifiedHighlight.trim() && (
                            <p className="text-xs text-muted-foreground mt-2 leading-snug">
                                {review.comment}
                            </p>
                        )}
                    </div>
                )}

                {/* Rating Bars */}
                {((review.squadChemistry !== undefined && review.squadChemistry > 0) ||
                  (review.consoulHost !== undefined && review.consoulHost > 0) ||
                  (review.tripVibe !== undefined && review.tripVibe > 0)) && (
                    <div className="py-1">
                        {renderBar('Squad Chemistry', review.squadChemistry)}
                        {renderBar('Consoul Host', review.consoulHost)}
                        {renderBar('Trip Vibe', review.tripVibe)}
                    </div>
                )}

                {/* Personality & FOMO */}
                <div className="flex gap-2">
                    {review.personalityBadge && (
                        <div 
                            className="flex-1 flex items-center justify-center text-xs font-semibold rounded p-1.5 text-center leading-tight border"
                            style={{ backgroundColor: `${accent.base}1A`, borderColor: `${accent.base}4D`, color: accent.base }}
                        >
                            {review.personalityBadge.split('—')[0].trim()}
                        </div>
                    )}
                    {review.fomoScore && review.fomoScore !== 'Mildly Sad' && (
                        <div className="flex-1 flex items-center justify-center text-[10px] font-semibold rounded p-1.5 text-amber-700 dark:text-[#FACC15] bg-amber-500/15 border border-amber-500/35 text-center leading-tight">
                            FOMO: {review.fomoScore.includes('Destroyed') ? 'Destroyed' : 'Devastated'}
                        </div>
                    )}
                </div>

                {/* Photos */}
                {review.images && review.images.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                        {review.images.map((img, i) => (
                            <img 
                                key={i} 
                                src={img} 
                                alt={`Trip photo ${i+1}`} 
                                className="w-12 h-12 rounded object-cover shrink-0 cursor-pointer border border-border hover:border-foreground/30"
                                onClick={() => {
                                    setLightboxIndex(i);
                                    setLightboxOpen(true);
                                }}
                            />
                        ))}
                    </div>
                )}

                {/* Honest Take */}
                {review.honestTake && (
                    <div className="mt-auto pt-2">
                        {!showHonestTake ? (
                            <button 
                                onClick={() => setShowHonestTake(true)}
                                className="w-full py-2 flex items-center justify-center gap-2 text-xs font-medium text-muted-foreground bg-foreground/[0.03] hover:bg-foreground/[0.06] rounded border border-border transition-colors"
                            >
                                <Eye className="w-3.5 h-3.5" />
                                Tap to unlock Honest Take
                            </button>
                        ) : (
                            <div className="bg-muted p-3 rounded border border-border">
                                <span className="text-[9px] uppercase font-semibold text-muted-foreground tracking-wider block mb-1">Honest Take</span>
                                <p className="text-xs text-foreground/80 leading-snug">{review.honestTake}</p>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Footer */}
            <div className="p-3 border-t border-border flex items-center justify-between bg-card">
                <span className="text-xs text-muted-foreground">Rebook?</span>
                <button 
                    onClick={handleLike}
                    className="flex items-center gap-1.5 text-xs font-medium transition-colors"
                    style={{ color: liked ? accent.base : 'var(--color-ink-muted)' }}
                >
                    <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                    {likes > 0 ? likes : ''}
                </button>
            </div>

            {/* Lightbox */}
            <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
                <DialogContent className="max-w-4xl bg-transparent border-none shadow-none p-0 flex flex-col items-center justify-center">
                    {review.images && review.images[lightboxIndex] && (
                        <img 
                            src={review.images[lightboxIndex]} 
                            alt="Review highlight" 
                            className="max-h-[85vh] max-w-full object-contain rounded-lg"
                        />
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}

export function CTACard({ onClick }: { onClick: () => void }) {
    return (
        <div 
            onClick={onClick}
            className="w-[264px] shrink-0 snap-start flex flex-col items-center justify-center rounded-2xl bg-card border border-dashed border-border cursor-pointer hover:bg-foreground/5 transition-colors group"
        >
            <div className="text-4xl mb-4 group-hover:scale-110 transition-transform">✍️</div>
            <h3 className="text-lg font-bold text-foreground mb-1">Add Your Voice</h3>
            <p className="text-sm text-muted-foreground mb-4">Review this trip.</p>
            <button className="px-5 py-2 rounded-full bg-foreground hover:bg-foreground/80 text-background font-semibold text-sm transition-colors">
                Drop a Review →
            </button>
        </div>
    );
}
