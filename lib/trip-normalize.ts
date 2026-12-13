export interface ItineraryDay {
  day: number;
  from: string;
  to?: string;
  title: string;
  description: string;
  meals: string[];
  experiencesCount: number;
  highlightExperience?: string;
}

export interface TravelRouteSegment {
  from: string;
  to: string;
  mode: 'train' | 'bus';
  classes: string[];
  departureTime: string;
  arrivalTime: string;
  duration?: string;
  notes?: string;
}

export interface TripRecord {
  id: string;
  slug?: string;
  title: string;
  destination: string;
  category: string;
  description: string;
  content: string;
  images: { url: string; deleteUrl?: string }[];
  status: string;
  startDate: string;
  endDate: string;
  price: number;
  originalPrice?: number;
  maxParticipants: number;
  currentParticipants?: number;
  difficulty?: string;
  duration?: string;
  countriesCount?: number;
  citiesCount?: number;
  included?: string[];
  notIncluded?: string[];
  itinerary?: ItineraryDay[];
  travelRoute?: TravelRouteSegment[];
  featured?: boolean;
  rating?: number;
  reviewCount?: number;
  registrationAmount?: number;
  mode?: 'bus' | 'train';
  price_3ac?: number;
  price_sleeper?: number;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Automatically parses unstructured trip content into the structured day-by-day
 * blueprint format so any trip in Firestore renders consistently.
 */
export function parseItineraryFromContent(raw: string, fallbackDestination = 'Expedition'): ItineraryDay[] {
  if (!raw || typeof raw !== 'string') return [];
  const dayRegex = /(?:^|\n)(?:###\s*)?Day\s*(\d+)[:\s–—-]+([^\n]+)/gi;
  const matches = [...raw.matchAll(dayRegex)];
  if (matches.length === 0) return [];

  return matches.map((m, idx) => {
    const dayNum = parseInt(m[1], 10);
    const dayTitle = m[2].trim();
    const startIndex = (m.index ?? 0) + m[0].length;
    const nextMatch = matches[idx + 1];
    const endIndex = nextMatch && nextMatch.index !== undefined ? nextMatch.index : raw.length;
    const bodyText = raw.slice(startIndex, endIndex).trim();

    let from = fallbackDestination;
    let to: string | undefined = undefined;
    if (dayTitle.toLowerCase().includes(' to ')) {
      const parts = dayTitle.split(/\s+to\s+/i);
      from = parts[0].replace(/^(journey|drive|transfer|trek)\s+/i, '').trim();
      to = parts[1].trim();
    } else if (dayTitle.includes('&')) {
      from = dayTitle.split('&')[0].trim();
    } else {
      from = dayTitle;
    }

    const paragraphs = bodyText.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    const firstSentence = (paragraphs[0] || dayTitle).split(/[.\n]/)[0].trim();
    const highlight = firstSentence.length > 10 && firstSentence.length < 90 ? firstSentence : dayTitle;

    const meals: string[] = [];
    const lowerBody = bodyText.toLowerCase();
    if (lowerBody.includes('breakfast')) meals.push('Breakfast Included');
    if (lowerBody.includes('dinner')) meals.push('Dinner Included');
    if (lowerBody.includes('lunch')) meals.push('Lunch Included');
    if (meals.length === 0) meals.push(idx === 0 ? 'Dinner Included' : 'Breakfast Included');

    return {
      day: dayNum,
      from,
      to,
      title: dayTitle,
      description: bodyText || dayTitle,
      highlightExperience: highlight,
      meals,
      experiencesCount: Math.max(1, paragraphs.length || 1),
    };
  });
}

/**
 * Normalizes itinerary, travel routes, counts, duration, and deposit defaults.
 */
export function normalizeTripForView<T extends Partial<TripRecord>>(rawTrip: T): TripRecord {
  const tripData: any = { ...rawTrip };

  if (!tripData.itinerary || tripData.itinerary.length === 0) {
    tripData.itinerary = parseItineraryFromContent(
      tripData.content || '',
      tripData.destination || tripData.title || 'Expedition'
    );
  }

  if (!tripData.travelRoute || tripData.travelRoute.length === 0) {
    if (tripData.itinerary && tripData.itinerary.length > 1) {
      tripData.travelRoute = tripData.itinerary.map((d: any, idx: number, arr: any[]) => ({
        from: d.from || tripData.destination || 'Departure Hub',
        to: d.to || arr[idx + 1]?.from || d.from,
        mode: tripData.mode || 'bus',
        classes: ['Force Urbania'],
        departureTime: '08:00',
        arrivalTime: '14:00',
        duration: '4h-6h',
        notes: d.highlightExperience || d.title,
      }));
    } else {
      tripData.travelRoute = [];
    }
  }

  if (!tripData.countriesCount) {
    tripData.countriesCount = 1;
  }

  if (!tripData.citiesCount) {
    const stops = new Set([
      ...(tripData.travelRoute || []).flatMap((r: any) => [r.from, r.to]).filter(Boolean),
      ...(tripData.itinerary || []).map((d: any) => d.from).filter(Boolean),
    ]);
    tripData.citiesCount = stops.size > 1 ? stops.size : (tripData.itinerary?.length || 4);
  }

  if (!tripData.duration && tripData.itinerary?.length) {
    tripData.duration = `${tripData.itinerary.length} Days`;
  }

  if (!tripData.registrationAmount) {
    tripData.registrationAmount = 999;
  }

  return tripData as TripRecord;
}
