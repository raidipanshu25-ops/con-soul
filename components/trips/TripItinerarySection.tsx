"use client";

import { useState } from "react";
import { Minus, Plus, Ticket, UtensilsCrossed } from "lucide-react";

export interface ItinerarySectionItem {
    day: number;
    from?: string;
    to?: string;
    title: string;
    description?: string;
    activities?: string[];
    meals?: string[];
    experiencesCount?: number;
    highlightExperience?: string;
}

interface TripItinerarySectionProps {
    itinerary: ItinerarySectionItem[];
    tripImages?: string[];
    heading?: string;
    defaultExpandFirst?: boolean;
}

function parseDescriptionBullets(description?: string): string[] {
    if (!description) return [];
    const normalized = description.replace(/\r\n/g, "\n").trim();
    if (!normalized) return [];

    // Split on newlines or inline bullet characters so "• A • B • C" renders cleanly
    const lines = normalized
        .split(/\n+|\s*•\s*/)
        .map((line) => line.replace(/^[•\-*]\s*/, "").trim())
        .filter(Boolean);

    return lines;
}

/**
 * Contiki-style collapsible day-by-day itinerary matching TripDetailClient ("Explore Itinerary").
 * Supports both Light and Dark themes via --color-* CSS variables.
 */
export function TripItinerarySection({
    itinerary,
    tripImages = [],
    heading,
    defaultExpandFirst = true,
}: TripItinerarySectionProps) {
    const [expandedDays, setExpandedDays] = useState<Set<number>>(() => {
        if (!defaultExpandFirst || itinerary.length === 0) return new Set();
        return new Set([itinerary[0].day || 1]);
    });

    const allExpanded =
        itinerary.length > 0 &&
        itinerary.every((d, idx) => expandedDays.has(d.day || idx + 1));

    const toggleDay = (dayNumber: number) => {
        setExpandedDays((prev) => {
            const next = new Set(prev);
            if (next.has(dayNumber)) {
                next.delete(dayNumber);
            } else {
                next.add(dayNumber);
            }
            return next;
        });
    };

    const toggleExpandAll = () => {
        if (allExpanded) {
            setExpandedDays(new Set());
        } else {
            setExpandedDays(new Set(itinerary.map((d, idx) => d.day || idx + 1)));
        }
    };

    if (!itinerary || itinerary.length === 0) return null;

    return (
        <section
            className="rounded-2xl p-5 sm:p-6 md:p-8 border shadow-sm space-y-6"
            style={{
                backgroundColor: "var(--color-canvas-raised)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-ink)",
            }}
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                    className="text-2xl md:text-3xl font-serif italic"
                    style={{ color: "var(--color-ink)" }}
                >
                    {heading || `${itinerary.length}-Day Itinerary`}
                </h2>
                <button
                    type="button"
                    onClick={toggleExpandAll}
                    className="px-4 py-1.5 rounded-full text-xs font-semibold transition-colors border"
                    style={{
                        backgroundColor: "var(--color-canvas)",
                        borderColor: "var(--color-border-subtle)",
                        color: "var(--color-ink-muted)",
                    }}
                >
                    {allExpanded ? "Collapse All Days" : "Expand All Days"}
                </button>
            </div>

            <div className="divide-y divide-[var(--color-border-subtle)]">
                {itinerary.map((dayItem, idx) => {
                    const dayNum = dayItem.day || idx + 1;
                    const isExpanded = expandedDays.has(dayNum);
                    const meals = Array.isArray(dayItem.meals) ? dayItem.meals.filter(Boolean) : [];
                    const experiencesCount = Number(dayItem.experiencesCount) || 0;
                    const routeHeading = dayItem.from || dayItem.title;
                    const bullets = parseDescriptionBullets(dayItem.description);
                    const activities = Array.isArray(dayItem.activities)
                        ? dayItem.activities.filter(Boolean)
                        : [];
                    const highlightImg =
                        tripImages.length > 0
                            ? tripImages[dayNum % tripImages.length] || tripImages[0]
                            : "";

                    return (
                        <div key={`${dayNum}-${idx}`} className="group">
                            <button
                                type="button"
                                onClick={() => toggleDay(dayNum)}
                                className="w-full text-left py-4 md:py-5 flex items-start md:items-center justify-between gap-4 hover:bg-[var(--color-border-subtle)]/30 transition-colors px-2 rounded-lg"
                                aria-expanded={isExpanded}
                            >
                                <div className="space-y-1 flex-1 min-w-0">
                                    <p
                                        className="text-xs font-semibold uppercase tracking-wider"
                                        style={{ color: "var(--color-ink-faint)" }}
                                    >
                                        Day {dayNum}
                                    </p>
                                    <h3 className="text-lg md:text-xl font-bold text-orange-500 leading-snug">
                                        {routeHeading}
                                        {dayItem.to && (
                                            <>
                                                {" "}
                                                <span
                                                    className="font-normal mx-1"
                                                    style={{ color: "var(--color-ink-faint)" }}
                                                >
                                                    &rarr;
                                                </span>{" "}
                                                <span className="text-orange-500">{dayItem.to}</span>
                                            </>
                                        )}
                                    </h3>

                                    {dayItem.from && dayItem.title && dayItem.title !== dayItem.from && (
                                        <p
                                            className="text-xs sm:text-sm font-medium"
                                            style={{ color: "var(--color-ink-muted)" }}
                                        >
                                            {dayItem.title}
                                        </p>
                                    )}

                                    {(meals.length > 0 || experiencesCount > 0) && (
                                        <div className="flex items-center gap-3 flex-wrap pt-1">
                                            {meals.length > 0 && (
                                                <div className="flex items-center gap-1.5">
                                                    <UtensilsCrossed className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                                                    <span
                                                        className="text-xs font-medium"
                                                        style={{ color: "var(--color-ink-muted)" }}
                                                    >
                                                        {meals.join(", ")}
                                                    </span>
                                                </div>
                                            )}
                                            {experiencesCount > 0 && (
                                                <div className="flex items-center gap-1.5">
                                                    <Ticket className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                                                    <span
                                                        className="text-xs font-medium"
                                                        style={{ color: "var(--color-ink-muted)" }}
                                                    >
                                                        {experiencesCount} Included experience
                                                        {experiencesCount > 1 ? "s" : ""}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div className="shrink-0 mt-1 md:mt-0">
                                    {isExpanded ? (
                                        <Minus className="w-5 h-5 text-orange-500" />
                                    ) : (
                                        <Plus
                                            className="w-5 h-5 group-hover:text-orange-500 transition-colors"
                                            style={{ color: "var(--color-ink-faint)" }}
                                        />
                                    )}
                                </div>
                            </button>

                            <div
                                className={`overflow-hidden transition-all duration-300 ease-in-out ${
                                    isExpanded ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0"
                                }`}
                            >
                                <div className="pb-6 pl-3 md:pl-6 pt-1">
                                    <div className="border-l-2 border-dashed border-orange-500/40 pl-5 sm:pl-6 space-y-5 ml-2">
                                        <div className="relative">
                                            <div
                                                className="absolute -left-[29px] sm:-left-[31px] top-1 w-4 h-4 rounded-full border-2 border-orange-500"
                                                style={{ backgroundColor: "var(--color-canvas-raised)" }}
                                            />
                                            <h4 className="text-base md:text-lg font-bold text-orange-500 mb-2">
                                                {dayItem.title || dayItem.from}
                                            </h4>

                                            {bullets.length > 1 ? (
                                                <ul className="space-y-1.5">
                                                    {bullets.map((line, lineIdx) => (
                                                        <li
                                                            key={lineIdx}
                                                            className="text-sm leading-relaxed flex items-start gap-2"
                                                            style={{ color: "var(--color-ink-muted)" }}
                                                        >
                                                            <span className="text-orange-500 mt-1.5 w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />
                                                            <span>{line}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            ) : bullets.length === 1 ? (
                                                <p
                                                    className="text-sm leading-relaxed whitespace-pre-line"
                                                    style={{ color: "var(--color-ink-muted)" }}
                                                >
                                                    {bullets[0]}
                                                </p>
                                            ) : null}

                                            {activities.length > 0 && (
                                                <ul className="space-y-1.5 mt-2">
                                                    {activities.map((act, actIdx) => (
                                                        <li
                                                            key={actIdx}
                                                            className="text-sm leading-relaxed flex items-start gap-2"
                                                            style={{ color: "var(--color-ink-muted)" }}
                                                        >
                                                            <span className="text-orange-500 mt-1.5 w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />
                                                            <span>{act}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>

                                        {dayItem.to && (
                                            <div className="relative">
                                                <div
                                                    className="absolute -left-[29px] sm:-left-[31px] top-1 w-4 h-4 rounded-full border-2 border-orange-500"
                                                    style={{ backgroundColor: "var(--color-canvas-raised)" }}
                                                />
                                                <h4 className="text-base font-bold text-orange-500">
                                                    {dayItem.to}
                                                </h4>
                                            </div>
                                        )}

                                        {dayItem.highlightExperience && (
                                            <div className="relative">
                                                <div className="absolute -left-[29px] sm:-left-[31px] top-3 w-4 h-4 rounded-full bg-orange-500" />
                                                <div
                                                    className="border rounded-xl p-3.5 sm:p-4 flex items-center gap-3.5 sm:gap-4"
                                                    style={{
                                                        backgroundColor: "var(--color-canvas)",
                                                        borderColor: "var(--color-border-subtle)",
                                                    }}
                                                >
                                                    {highlightImg && (
                                                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg overflow-hidden shrink-0">
                                                            <img
                                                                src={highlightImg}
                                                                alt={dayItem.highlightExperience}
                                                                className="w-full h-full object-cover"
                                                            />
                                                        </div>
                                                    )}
                                                    <div className="min-w-0">
                                                        <p
                                                            className="text-[11px] uppercase tracking-wider mb-0.5 font-semibold"
                                                            style={{ color: "var(--color-ink-faint)" }}
                                                        >
                                                            Included Experience
                                                        </p>
                                                        <p className="text-sm font-semibold text-orange-500 leading-snug">
                                                            {dayItem.highlightExperience}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {meals.length > 0 && (
                                            <div className="flex flex-wrap gap-2">
                                                {meals.map((m) => (
                                                    <span
                                                        key={m}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border"
                                                        style={{
                                                            backgroundColor: "var(--color-canvas)",
                                                            borderColor: "var(--color-border-subtle)",
                                                            color: "var(--color-ink-muted)",
                                                        }}
                                                    >
                                                        <UtensilsCrossed className="w-3 h-3 text-orange-500" />
                                                        {m}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
