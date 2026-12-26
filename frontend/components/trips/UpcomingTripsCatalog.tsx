'use client';

import { useState } from 'react';
import { TripRowItem } from '@/frontend/components/trips/TripRowItem';
import { Sparkles, Compass } from 'lucide-react';
import type { TripRecord } from '@/frontend/lib/trip-normalize';

interface UpcomingTripsCatalogProps {
  initialTrips: TripRecord[];
  badgeText?: string;
  headingWord1?: string;
  headingAccent?: string;
  subtitle?: string;
  detailBasePath?: string;
}

export function UpcomingTripsCatalog({
  initialTrips,
  badgeText = 'Upcoming Departures • Female-Safe & Institute-ID Verified',
  headingWord1 = 'Upcoming',
  headingAccent = 'trips',
  subtitle = 'Pan-India group travel & youth expeditions verified via official university and institute ID cards — travel safely and exchange culture, thoughts, ideas & careers.',
  detailBasePath = '/trip',
}: UpcomingTripsCatalogProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const categories = [
    { id: 'all', label: 'All Expeditions' },
    { id: 'mountain', label: 'Himalayas & Mountains' },
    { id: 'beach', label: 'Coastal & Beach' },
    { id: 'adventure', label: 'Adventure' },
    { id: 'cultural', label: 'Cultural' },
  ];

  const filteredTrips = initialTrips.filter((trip) => {
    if (selectedCategory === 'all') return true;
    const cat = (trip.category || '').toLowerCase();
    const title = (trip.title || '').toLowerCase();
    const dest = (trip.destination || '').toLowerCase();

    if (selectedCategory === 'mountain') {
      return cat.includes('mountain') || cat.includes('trek') || title.includes('himalay') || dest.includes('manali') || dest.includes('kasol');
    }
    if (selectedCategory === 'beach') {
      return cat.includes('beach') || cat.includes('coast') || title.includes('goa') || dest.includes('goa') || dest.includes('vizag');
    }
    if (selectedCategory === 'adventure') {
      return cat.includes('adventure') || title.includes('adventure');
    }
    if (selectedCategory === 'cultural') {
      return cat.includes('cultural') || cat.includes('heritage') || title.includes('maikal') || dest.includes('amarkantak');
    }
    return cat.includes(selectedCategory);
  });

  return (
    <>
      {/* ── Hero Banner ────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-28 pb-14 md:pt-36 md:pb-20 px-4">
        <div className="absolute inset-0 bg-gradient-to-br from-orange-500/10 via-transparent to-emerald-500/5 pointer-events-none" />
        <div className="container mx-auto max-w-5xl text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-500/10 border border-orange-500/25 mb-5">
            <Sparkles className="w-3.5 h-3.5 text-orange-700 dark:text-orange-400" />
            <span className="text-[11px] font-bold text-orange-700 dark:text-orange-400 uppercase tracking-[0.2em]">
              {badgeText}
            </span>
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black uppercase tracking-tight text-[var(--color-ink)] leading-[0.95] mb-5">
            {headingWord1}{' '}
            <span className="font-serif italic font-normal text-orange-700 dark:text-orange-400 lowercase">
              {headingAccent}
            </span>
          </h1>

          <p className="text-base md:text-lg text-[var(--color-ink-muted)] max-w-2xl mx-auto leading-relaxed mb-8">
            {subtitle}
          </p>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 max-w-2xl mx-auto">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-orange-600 text-white shadow-md shadow-orange-600/30 scale-105'
                    : 'bg-foreground/[0.05] hover:bg-foreground/[0.08] text-[var(--color-ink-muted)] border border-[var(--color-border-subtle)]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── Trips Grid / List in Blueprint Layout Style ── */}
      <section className="container mx-auto px-4 pb-24 max-w-5xl">
        {filteredTrips.length > 0 ? (
          <div className="flex flex-col gap-6 md:gap-8">
            {filteredTrips.map((trip, index) => (
              <TripRowItem
                key={trip.id}
                trip={trip}
                index={index}
                detailBasePath={detailBasePath}
              />
            ))}
          </div>
        ) : (
          <div className="max-w-md mx-auto text-center py-16 px-6 rounded-3xl border border-[var(--color-border-subtle)] bg-[var(--color-canvas-raised)]">
            <Compass className="w-10 h-10 text-orange-700 dark:text-orange-400 mx-auto mb-3 opacity-80" />
            <h3 className="text-lg font-bold text-[var(--color-ink)] mb-2">
              No expeditions found in this category
            </h3>
            <p className="text-xs text-[var(--color-ink-muted)] mb-5">
              Check out all departures or suggest a new route for our next season.
            </p>
            {selectedCategory !== 'all' && (
              <button
                onClick={() => setSelectedCategory('all')}
                className="text-xs font-bold text-orange-700 dark:text-orange-400 hover:underline cursor-pointer"
              >
                View All Expeditions &rarr;
              </button>
            )}
          </div>
        )}
      </section>
    </>
  );
}
