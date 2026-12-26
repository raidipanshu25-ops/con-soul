'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Calendar, MapPin, ArrowRight, ShieldCheck, Star, Mountain } from 'lucide-react';

const OPTIMIZABLE_HOSTS = new Set([
  'i.ibb.co',
  'img.clerk.com',
  'lh3.googleusercontent.com',
  'images.unsplash.com',
]);

function canOptimizeImage(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && OPTIMIZABLE_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

interface TripRowItemProps {
  trip: any;
  index: number;
  detailBasePath?: string;
}

export function TripRowItem({ trip, index, detailBasePath = '/trip' }: TripRowItemProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return date.toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
      timeZone: 'Asia/Kolkata',
    });
  };

  const startDateFormatted = formatDate(trip.startDate);
  const endDateFormatted = formatDate(trip.endDate);
  const dateRange = startDateFormatted && endDateFormatted ? `${startDateFormatted} - ${endDateFormatted}` : trip.duration || 'Flexible Dates';

  // Contiki-style Route formatting: prioritize travelRoute stops if present, otherwise parse destination
  const routeString = trip.destination || 'Expedition Route';
  const routeStops: string[] = trip.travelRoute && trip.travelRoute.length > 0
    ? Array.from(new Set(trip.travelRoute.flatMap((r: any) => [r.from, r.to]).filter(Boolean))) as string[]
    : routeString.includes('→')
    ? routeString.split('→').map((s: string) => s.trim())
    : routeString.includes(' - ')
    ? routeString.split(' - ').map((s: string) => s.trim())
    : [routeString];

  const durationDays = trip.duration?.match(/\d+/)?.[0] || (trip.duration ? trip.duration : '7');
  const countriesCount = trip.countriesCount || 1;
  const citiesCount = trip.citiesCount || (routeStops.length > 1 ? routeStops.length : 4);
  const transitMode = trip.mode === 'train' ? 'Train & Coach' : 'Force Urbania';
  const registrationDeposit = trip.registrationAmount && Number(trip.registrationAmount) > 0
    ? Number(trip.registrationAmount)
    : null;
  const tripTargetUrl = `${detailBasePath}/${trip.slug || trip.id}`;

  return (
    <div className="w-full max-w-5xl mx-auto rounded-2xl overflow-hidden border border-[var(--color-border-subtle)] bg-[var(--color-canvas-raised)] hover:border-orange-500/40 transition-all duration-300 shadow-sm hover:shadow-xl group">
      <div className="flex flex-col lg:flex-row lg:h-[270px]">
        {/* ── Left: Image — balanced horizontal strip on desktop ── */}
        <div className="relative w-full h-56 sm:h-60 lg:h-full lg:w-[360px] shrink-0 overflow-hidden bg-zinc-900">
          {trip.images?.[0]?.url && !imageFailed ? (
            <Image
              src={trip.images[0].url}
              alt={trip.title}
              fill
              sizes="(max-width: 1024px) 100vw, 360px"
              quality={75}
              priority={index === 0}
              unoptimized={!canOptimizeImage(trip.images[0].url)}
              onError={() => setImageFailed(true)}
              className="object-cover transition-transform duration-700 group-hover:scale-105"
            />
          ) : (
            <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-zinc-800 via-zinc-900 to-black">
              <Mountain className="w-10 h-10 text-white/30" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

          {/* Overlays */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
            <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white border border-white/15">
              {trip.category || 'Group Tour'}
            </span>
            {registrationDeposit && (
              <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-orange-600 text-white shadow-md shadow-orange-600/25">
                ₹{registrationDeposit} Token
              </span>
            )}
          </div>
          <div className="absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between text-[11px] text-white/90">
            <span className="inline-flex items-center gap-1 font-bold bg-white/15 backdrop-blur-md px-2 py-0.5 rounded-full border border-white/20">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              {trip.rating || '4.8'}
            </span>
            <span className="font-semibold text-white/80">{trip.maxParticipants || 24} spots</span>
          </div>
        </div>

        {/* ── Right: Info — fills remaining width cleanly ── */}
        <div className="w-full lg:flex-1 min-w-0 p-5 sm:p-6 flex flex-col justify-between gap-2.5">
          <div className="space-y-2 min-w-0">
            {/* Route + Departure Dates */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-orange-700 dark:text-orange-400 uppercase tracking-wider min-w-0">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{routeStops.length > 1 ? routeStops.join(' → ') : routeString}</span>
              </div>
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-ink-faint)] shrink-0">
                <Calendar className="w-3 h-3" />
                {dateRange}
              </span>
            </div>

            {/* Title */}
            <h3 className="text-xl sm:text-2xl font-black text-[var(--color-ink)] leading-tight tracking-tight uppercase group-hover:text-orange-700 dark:group-hover:text-orange-400 transition-colors line-clamp-2">
              {trip.title}
            </h3>

            {/* Stats */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-[var(--color-ink-muted)]">
              <span><strong className="text-[var(--color-ink)]">{durationDays}</strong> Days</span>
              <span className="text-[var(--color-border-subtle)]">·</span>
              <span><strong className="text-[var(--color-ink)]">{countriesCount}</strong> {countriesCount > 1 ? 'Countries' : 'Region'}</span>
              <span className="text-[var(--color-border-subtle)]">·</span>
              <span><strong className="text-[var(--color-ink)]">{citiesCount}</strong> Stops</span>
              <span className="text-[var(--color-border-subtle)]">·</span>
              <span className="text-orange-700 dark:text-orange-400 font-bold">{transitMode}</span>
            </div>

            {/* Campus Tribe strip */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-ink-faint)] mr-0.5">
                Tribe:
              </span>
              {['IITs', 'BITS', 'SRCC', 'DU', 'NIFT', 'AIIMS'].map((campus) => (
                <span
                  key={campus}
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-foreground/[0.04] border border-[var(--color-border-subtle)] text-[var(--color-ink-muted)]"
                >
                  {campus}
                </span>
              ))}
            </div>
          </div>

          {/* Price + CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2.5 border-t border-[var(--color-border-subtle)]">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-[10px] uppercase font-bold tracking-wider text-[var(--color-ink-faint)]">From</span>
              <span className="text-xl sm:text-2xl font-black text-[var(--color-ink)]">₹{Number(trip.price).toLocaleString('en-IN')}</span>
              {trip.originalPrice && trip.originalPrice > trip.price && (
                <span className="text-xs line-through text-[var(--color-ink-faint)]">₹{Number(trip.originalPrice).toLocaleString('en-IN')}</span>
              )}
              {registrationDeposit && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 ml-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Reserve for ₹{registrationDeposit}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
              <Link
                href={tripTargetUrl}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 border border-[var(--color-border-hover)] hover:border-orange-500/60 hover:bg-orange-500/5 text-[var(--color-ink)] font-bold py-2.5 px-3.5 sm:px-4 rounded-xl text-xs uppercase tracking-wider transition-all whitespace-nowrap"
              >
                Explore Itinerary
              </Link>
              <Link
                href={`/trip/${trip.id}/join`}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 text-white font-bold py-2.5 px-4 sm:px-5 rounded-xl text-xs uppercase tracking-wider transition-all shadow-sm shadow-orange-600/20 hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
              >
                Book Now <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
