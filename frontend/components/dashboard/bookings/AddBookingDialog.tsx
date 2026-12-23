"use client";

import { useState, useEffect, useMemo } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/frontend/components/ui/dialog";
import { Button } from "@/frontend/components/ui/button";
import { Input } from "@/frontend/components/ui/input";
import { Label } from "@/frontend/components/ui/label";
import { toast } from "@/frontend/hooks/use-toast";
import { Loader2, UserPlus } from "lucide-react";

export interface AddBookingTripOption {
    id: string;
    title?: string;
    name?: string;
    destination?: string;
    price?: number;
    price_3ac?: number;
    price_sleeper?: number;
    registrationAmount?: number;
    maxParticipants?: number;
    currentParticipants?: number;
    completed?: boolean;
    status?: string;
}

interface AddBookingDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    fixedTripId?: string;
    preloadedTrips?: AddBookingTripOption[];
    onSuccess?: (result: {
        id: string;
        tripId: string;
        fullName: string;
        email: string;
    }) => void;
}

const INITIAL_FORM = {
    tripId: "",
    fullName: "",
    email: "",
    mobileNo: "",
    aadhaarNo: "",
    transportMode: "",
    amountPaid: "",
    paymentMethod: "cash",
    seatNumber: "",
    note: "",
};

/**
 * Shared admin dialog to manually create a traveler booking and surface it in their My Trips.
 */
export function AddBookingDialog({
    open,
    onOpenChange,
    fixedTripId,
    preloadedTrips,
    onSuccess,
}: AddBookingDialogProps) {
    const [trips, setTrips] = useState<AddBookingTripOption[]>([]);
    const [loadingTrips, setLoadingTrips] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState(INITIAL_FORM);

    useEffect(() => {
        if (!open) return;

        let cancelled = false;

        if (fixedTripId) {
            setForm((prev) => ({ ...prev, tripId: fixedTripId }));
            const cached = preloadedTrips?.find((t) => t.id === fixedTripId);
            if (cached) {
                setTrips([cached]);
                return;
            }

            setLoadingTrips(true);
            fetch(`/api/trips/${encodeURIComponent(fixedTripId)}`)
                .then(async (res) => {
                    if (!res.ok) return;
                    const data = await res.json();
                    if (!cancelled && data?.id) {
                        setTrips([data]);
                        setForm((prev) => ({ ...prev, tripId: data.id }));
                    }
                })
                .catch(() => {})
                .finally(() => {
                    if (!cancelled) setLoadingTrips(false);
                });

            return () => {
                cancelled = true;
            };
        }

        if (preloadedTrips && preloadedTrips.length > 0) {
            setTrips(preloadedTrips);
            setForm((prev) => ({
                ...prev,
                tripId:
                    prev.tripId ||
                    preloadedTrips.find((t) => !t.completed)?.id ||
                    preloadedTrips[0].id,
            }));
            return;
        }

        setLoadingTrips(true);
        fetch("/api/dashboard/trips")
            .then(async (res) => {
                if (!res.ok) return;
                const payload = await res.json();
                const list: AddBookingTripOption[] = Array.isArray(payload?.data)
                    ? payload.data
                    : [];
                if (!cancelled) {
                    setTrips(list);
                    if (list.length > 0) {
                        setForm((prev) => ({
                            ...prev,
                            tripId:
                                prev.tripId ||
                                list.find((t) => !t.completed)?.id ||
                                list[0].id,
                        }));
                    }
                }
            })
            .catch(() => {})
            .finally(() => {
                if (!cancelled) setLoadingTrips(false);
            });

        return () => {
            cancelled = true;
        };
    }, [open, fixedTripId, preloadedTrips]);

    const activeTrip = useMemo(() => {
        const targetId = fixedTripId || form.tripId;
        return trips.find((t) => t.id === targetId) || null;
    }, [trips, fixedTripId, form.tripId]);

    const totalAmount = useMemo(() => {
        if (!activeTrip) return 0;
        if (form.transportMode === "3ac" && Number(activeTrip.price_3ac) > 0) {
            return Number(activeTrip.price_3ac);
        }
        if (
            form.transportMode === "sleeper" &&
            Number(activeTrip.price_sleeper) > 0
        ) {
            return Number(activeTrip.price_sleeper);
        }
        return Number(activeTrip.price) || 0;
    }, [activeTrip, form.transportMode]);

    const paidAmount = Math.max(0, Number(form.amountPaid) || 0);
    const remainingAmount = Math.max(0, totalAmount - paidAmount);

    const statusPreview = useMemo(() => {
        if (totalAmount > 0 && paidAmount >= totalAmount) {
            return {
                label: "Confirmed (Fully Paid)",
                className:
                    "text-green-400 bg-green-500/10 border-green-500/30",
            };
        }
        if (paidAmount > 0) {
            return {
                label: `Registration Confirmed (₹${remainingAmount.toLocaleString()} due in My Trips)`,
                className:
                    "text-amber-400 bg-amber-500/10 border-amber-500/30",
            };
        }
        return {
            label:
                totalAmount > 0
                    ? `Admin Registered (Unpaid — ₹${totalAmount.toLocaleString()} payable in My Trips)`
                    : "Admin Registered (Unpaid)",
            className: "text-sky-400 bg-sky-500/10 border-sky-500/30",
        };
    }, [totalAmount, paidAmount, remainingAmount]);

    const handleClose = (nextOpen: boolean) => {
        if (!nextOpen && !submitting) {
            setForm(fixedTripId ? { ...INITIAL_FORM, tripId: fixedTripId } : INITIAL_FORM);
        }
        onOpenChange(nextOpen);
    };

    const handleSubmit = async (e?: React.FormEvent) => {
        e?.preventDefault();

        const targetTripId = (fixedTripId || activeTrip?.id || form.tripId).trim();
        const trimmedName = form.fullName.trim();
        const normalizedEmail = form.email.trim().toLowerCase();
        const trimmedMobile = form.mobileNo.trim();

        if (!targetTripId || !trimmedName || !normalizedEmail || !trimmedMobile) {
            toast({
                title: "Missing details",
                description: "Trip, full name, email, and mobile number are required.",
                variant: "destructive",
            });
            return;
        }

        setSubmitting(true);
        try {
            const res = await fetch("/api/bookings/admin", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tripId: targetTripId,
                    fullName: trimmedName,
                    email: normalizedEmail,
                    mobileNo: trimmedMobile,
                    aadhaarNo: form.aadhaarNo.trim() || undefined,
                    transportMode: form.transportMode || undefined,
                    amountPaid: paidAmount,
                    paymentMethod: form.paymentMethod,
                    seatNumber: form.seatNumber.trim() || undefined,
                    note: form.note.trim() || undefined,
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                toast({
                    title: "Error",
                    description: data.error || "Failed to create booking",
                    variant: "destructive",
                });
                return;
            }

            const tripLabel =
                activeTrip?.title || activeTrip?.name || "selected trip";
            toast({
                title: data.emailSent === false ? "Booking Added (Email Failed)" : "Booking Added",
                description:
                    data.emailSent === false
                        ? `${trimmedName} is booked on ${tripLabel}, but the email notification failed to send. Check email logs.`
                        : `${trimmedName} is now booked on ${tripLabel} and visible in My Trips for ${normalizedEmail}.`,
                variant: data.emailSent === false ? "destructive" : "default",
            });

            const createdId = data?.data?.id || "";
            setForm(fixedTripId ? { ...INITIAL_FORM, tripId: fixedTripId } : INITIAL_FORM);
            onOpenChange(false);
            onSuccess?.({
                id: createdId,
                tripId: targetTripId,
                fullName: trimmedName,
                email: normalizedEmail,
            });
        } catch {
            toast({
                title: "Error",
                description: "Failed to create booking",
                variant: "destructive",
            });
        } finally {
            setSubmitting(false);
        }
    };

    const sortedTrips = useMemo(() => {
        return [...trips].sort((a, b) => Number(!!a.completed) - Number(!!b.completed));
    }, [trips]);

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="bg-zinc-950 border-white/10 text-white max-w-lg max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-white">
                        <UserPlus className="w-5 h-5 text-gold" />
                        Add Manual Booking
                    </DialogTitle>
                    <DialogDescription className="text-gray-400">
                        Add a traveler directly from the admin panel. The booking
                        appears immediately in their My Trips when signed in with the same email.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4 py-2">
                    {!fixedTripId ? (
                        <div>
                            <Label className="text-gray-300">Select Trip *</Label>
                            <select
                                value={form.tripId}
                                onChange={(e) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        tripId: e.target.value,
                                    }))
                                }
                                disabled={loadingTrips}
                                className="w-full mt-1 px-3 py-2 rounded-md bg-white/5 border border-white/10 text-white text-sm"
                            >
                                {loadingTrips && (
                                    <option value="" className="bg-zinc-900 text-white">
                                        Loading trips...
                                    </option>
                                )}
                                {!loadingTrips && sortedTrips.length === 0 && (
                                    <option value="" className="bg-zinc-900 text-white">
                                        No trips found
                                    </option>
                                )}
                                {sortedTrips.map((trip) => {
                                    const label =
                                        trip.title || trip.name || "Untitled Trip";
                                    const dest = trip.destination
                                        ? ` (${trip.destination})`
                                        : "";
                                    const price =
                                        Number(trip.price) > 0
                                            ? ` — ₹${Number(trip.price).toLocaleString()}`
                                            : "";
                                    const suffix = trip.completed ? " [Completed]" : "";
                                    return (
                                        <option
                                            key={trip.id}
                                            value={trip.id}
                                            className="bg-zinc-900 text-white"
                                        >
                                            {label}
                                            {dest}
                                            {price}
                                            {suffix}
                                        </option>
                                    );
                                })}
                            </select>
                        </div>
                    ) : (
                        activeTrip && (
                            <div className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 flex items-center justify-between gap-2 text-xs">
                                <span className="font-medium text-white truncate">
                                    {activeTrip.title || activeTrip.name}
                                </span>
                                {Number(activeTrip.maxParticipants) > 0 && (
                                    <span className="text-gray-400 shrink-0">
                                        {Number(activeTrip.currentParticipants) || 0}/
                                        {activeTrip.maxParticipants} booked
                                    </span>
                                )}
                            </div>
                        )
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <Label className="text-gray-300">Full Name *</Label>
                            <Input
                                value={form.fullName}
                                onChange={(e) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        fullName: e.target.value,
                                    }))
                                }
                                placeholder="e.g. Riya Sharma"
                                className="bg-white/5 border-white/10 text-white mt-1"
                            />
                        </div>
                        <div>
                            <Label className="text-gray-300">Mobile No *</Label>
                            <Input
                                value={form.mobileNo}
                                onChange={(e) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        mobileNo: e.target.value,
                                    }))
                                }
                                placeholder="e.g. 9876543210"
                                className="bg-white/5 border-white/10 text-white mt-1"
                            />
                        </div>
                    </div>

                    <div>
                        <Label className="text-gray-300">Traveler Email *</Label>
                        <Input
                            type="email"
                            value={form.email}
                            onChange={(e) =>
                                setForm((prev) => ({
                                    ...prev,
                                    email: e.target.value,
                                }))
                            }
                            placeholder="Must match the account email used for login"
                            className="bg-white/5 border-white/10 text-white mt-1"
                        />
                        <p className="text-[11px] text-gray-500 mt-1">
                            Matched case-insensitively with the traveler&apos;s Google/email sign-in to show in My Trips.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <Label className="text-gray-300">
                                Aadhaar No (Optional)
                            </Label>
                            <Input
                                value={form.aadhaarNo}
                                onChange={(e) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        aadhaarNo: e.target.value,
                                    }))
                                }
                                placeholder="12-digit number"
                                className="bg-white/5 border-white/10 text-white mt-1"
                            />
                        </div>
                        <div>
                            <Label className="text-gray-300">
                                Seat / Berth No (Optional)
                            </Label>
                            <Input
                                value={form.seatNumber}
                                onChange={(e) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        seatNumber: e.target.value,
                                    }))
                                }
                                placeholder="Auto-assigned if paid"
                                className="bg-white/5 border-white/10 text-white mt-1"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <Label className="text-gray-300">
                                Transport Mode (Optional)
                            </Label>
                            <select
                                value={form.transportMode}
                                onChange={(e) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        transportMode: e.target.value,
                                    }))
                                }
                                className="w-full mt-1 px-3 py-2 rounded-md bg-white/5 border border-white/10 text-white text-sm"
                            >
                                <option value="" className="bg-zinc-900 text-white">
                                    Standard
                                    {Number(activeTrip?.price) > 0
                                        ? ` (₹${Number(activeTrip?.price).toLocaleString()})`
                                        : ""}
                                </option>
                                <option
                                    value="sleeper"
                                    className="bg-zinc-900 text-white"
                                >
                                    Sleeper
                                    {Number(activeTrip?.price_sleeper) > 0
                                        ? ` (₹${Number(activeTrip?.price_sleeper).toLocaleString()})`
                                        : ""}
                                </option>
                                <option
                                    value="3ac"
                                    className="bg-zinc-900 text-white"
                                >
                                    3AC
                                    {Number(activeTrip?.price_3ac) > 0
                                        ? ` (₹${Number(activeTrip?.price_3ac).toLocaleString()})`
                                        : ""}
                                </option>
                            </select>
                        </div>

                        <div>
                            <Label className="text-gray-300">Payment Method</Label>
                            <select
                                value={form.paymentMethod}
                                onChange={(e) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        paymentMethod: e.target.value,
                                    }))
                                }
                                className="w-full mt-1 px-3 py-2 rounded-md bg-white/5 border border-white/10 text-white text-sm"
                            >
                                <option
                                    value="cash"
                                    className="bg-zinc-900 text-white"
                                >
                                    Cash
                                </option>
                                <option
                                    value="upi_direct"
                                    className="bg-zinc-900 text-white"
                                >
                                    UPI Direct
                                </option>
                                <option
                                    value="bank_transfer"
                                    className="bg-zinc-900 text-white"
                                >
                                    Bank Transfer
                                </option>
                            </select>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <Label className="text-gray-300">
                                Initial Payment Received (₹)
                            </Label>
                            {totalAmount > 0 && (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setForm((prev) => ({
                                                ...prev,
                                                amountPaid: "0",
                                            }))
                                        }
                                        className="text-[11px] px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300"
                                    >
                                        ₹0 Unpaid
                                    </button>
                                    {Number(activeTrip?.registrationAmount) > 0 &&
                                        Number(activeTrip?.registrationAmount) <
                                            totalAmount && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setForm((prev) => ({
                                                        ...prev,
                                                        amountPaid: String(
                                                            activeTrip?.registrationAmount
                                                        ),
                                                    }))
                                                }
                                                className="text-[11px] px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300"
                                            >
                                                Reg ₹
                                                {Number(
                                                    activeTrip?.registrationAmount
                                                ).toLocaleString()}
                                            </button>
                                        )}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setForm((prev) => ({
                                                ...prev,
                                                amountPaid: String(totalAmount),
                                            }))
                                        }
                                        className="text-[11px] px-2 py-0.5 rounded bg-green-500/15 hover:bg-green-500/25 border border-green-500/30 text-green-300"
                                    >
                                        Mark Full Payment Received (₹
                                        {totalAmount.toLocaleString()})
                                    </button>
                                </div>
                            )}
                        </div>
                        <Input
                            type="number"
                            min={0}
                            value={form.amountPaid}
                            onChange={(e) =>
                                setForm((prev) => ({
                                    ...prev,
                                    amountPaid: e.target.value,
                                }))
                            }
                            placeholder="0"
                            className="bg-white/5 border-white/10 text-white"
                        />
                        <div
                            className={`text-xs px-3 py-2 rounded-lg border ${statusPreview.className}`}
                        >
                            {statusPreview.label}
                        </div>
                    </div>

                    <div>
                        <Label className="text-gray-300">Note (Optional)</Label>
                        <Input
                            value={form.note}
                            onChange={(e) =>
                                setForm((prev) => ({
                                    ...prev,
                                    note: e.target.value,
                                }))
                            }
                            placeholder="e.g. Paid cash at campus desk"
                            className="bg-white/5 border-white/10 text-white mt-1"
                        />
                    </div>

                    <DialogFooter className="pt-2">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => handleClose(false)}
                            disabled={submitting}
                            className="text-gray-400"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={submitting || !form.tripId}
                            className="bg-amber-500 hover:bg-amber-600 text-black font-semibold"
                        >
                            {submitting ? (
                                <span className="flex items-center gap-2">
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Creating...
                                </span>
                            ) : (
                                "Create Booking"
                            )}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
