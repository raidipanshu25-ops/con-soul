"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/frontend/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/frontend/components/ui/card";
import { Button } from "@/frontend/components/ui/button";
import { Input } from "@/frontend/components/ui/input";
import { Label } from "@/frontend/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/frontend/components/ui/dialog";
import { toast } from "@/frontend/hooks/use-toast";
import { Loader2, Check, X, User, Phone, Mail, Calendar, ArrowLeft, AlertCircle, Trash2, Shield, FileText } from "lucide-react";
import Link from "next/link";
import { AddBookingDialog } from "@/frontend/components/dashboard/bookings/AddBookingDialog";
import { getAadhaarUploadState } from "@/frontend/lib/aadhaar";
import { getDeclarationState } from "@/frontend/lib/declaration";

interface Booking {
    id: string;
    tripId: string;
    fullName: string;
    email: string;
    mobileNo: string;
    status: 'pending' | 'confirmed' | 'rejected' | 'registrationConfirmed' | 'admin_registered';
    seatNumber?: string;
    createdAt: string;
    paymentScreenshot?: string; // legacy
    razorpayPaymentId?: string;
    razorpayOrderId?: string;
    paymentStatus?: string;
    amount?: number;
    amountPaid?: number;
    aadhaarNo?: string;
    aadhaarImage?: string;
    aadhaarFrontImage?: string;
    aadhaarBackImage?: string;
    passportPhotoUrl?: string;
    signedDeclarationUrl?: string;
    declarationPdfCopyId?: string;
    declarationPdfSavedAt?: string;
    declarationSubmittedAt?: string;
    declarationStatus?: string;
    confirmationEmailSentAt?: string;
    registrationEmailSentAt?: string;
    reminderEmailSentAt?: string;
    statusEmailSentAt?: string;
    ticketEmailSentAt?: string;
    lastEmailType?: string;
    lastEmailProvider?: string;
    lastEmailAttemptAt?: string;
    lastEmailError?: string | null;
}

function getEmailTargetKind(booking: Booking): "confirmed" | "remaining" | null {
    const amount = Number(booking.amount) || 0;
    const paid = Number(booking.amountPaid) || 0;
    const remaining = Math.max(0, amount - paid);
    if (booking.status === "confirmed" && (booking.paymentStatus === "paid" || remaining === 0)) {
        return "confirmed";
    }
    if (
        remaining > 0 &&
        (booking.status === "registrationConfirmed" ||
            booking.paymentStatus === "partial" ||
            booking.paymentStatus === "unpaid")
    ) {
        return "remaining";
    }
    return null;
}

export default function TripBookingsPage() {
    const params = useParams();
    const router = useRouter();
    const [bookings, setBookings] = useState<Booking[]>([]);
    const [loading, setLoading] = useState(true);
    const [confirmingBooking, setConfirmingBooking] = useState<Booking | null>(null);
    const [deletingBookingId, setDeletingBookingId] = useState<string | null>(null);
    const [seatNumber, setSeatNumber] = useState("");
    const [processing, setProcessing] = useState(false);
    const [showAddBooking, setShowAddBooking] = useState(false);

    const [showAllotSeats, setShowAllotSeats] = useState(false);
    const [ticketFile, setTicketFile] = useState<File | null>(null);
    const [ticketText, setTicketText] = useState("");
    const [parsingTicket, setParsingTicket] = useState(false);
    const [parsedPassengers, setParsedPassengers] = useState<any[]>([]);
    const [seatMappings, setSeatMappings] = useState<Record<number, string>>({}); // srNo -> bookingId
    const [allottingSeats, setAllottingSeats] = useState(false);

    const [showSendEmails, setShowSendEmails] = useState(false);
    const [emailMode, setEmailMode] = useState<"both" | "confirmed" | "remaining">("both");
    const [selectedEmailIds, setSelectedEmailIds] = useState<Set<string>>(new Set());
    const [sendingEmails, setSendingEmails] = useState(false);

    useEffect(() => {
        fetchBookings();
    }, [params.id]);

    const fetchBookings = async () => {
        try {
            const res = await fetch(`/api/trips/${params.id}/bookings`);
            if (res.ok) {
                const data = await res.json();
                setBookings(data);
            } else {
                toast({
                    title: "Error",
                    description: "Failed to fetch bookings",
                    variant: "destructive"
                });
            }
        } catch (error) {
            console.error("Error:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleConfirm = async () => {
        if (!confirmingBooking || !seatNumber) return;

        setProcessing(true);
        try {
            const res = await fetch(`/api/bookings/${confirmingBooking.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    status: "confirmed",
                    seatNumber
                })
            });

            if (res.ok) {
                const data = await res.json().catch(() => ({}));
                toast({
                    title: data.emailSent === false ? "Confirmed (Email Failed)" : "Success",
                    description:
                        data.emailSent === false
                            ? "Booking confirmed, but the confirmation email failed to send. Check email logs."
                            : "Booking confirmed successfully",
                    variant: data.emailSent === false ? "destructive" : "default",
                });
                setBookings(prev => prev.map(b =>
                    b.id === confirmingBooking.id
                        ? { ...b, status: "confirmed", seatNumber }
                        : b
                ));
                setConfirmingBooking(null);
                setSeatNumber("");
                fetchBookings();
            } else {
                throw new Error("Failed to confirm");
            }
        } catch (error) {
            toast({
                title: "Error",
                description: "Failed to confirm booking",
                variant: "destructive"
            });
        } finally {
            setProcessing(false);
        }
    };

    const handleReject = async (bookingId: string) => {
        if (!confirm("Are you sure you want to reject this booking?")) return;

        try {
            const res = await fetch(`/api/bookings/${bookingId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: "rejected" })
            });

            if (res.ok) {
                const data = await res.json().catch(() => ({}));
                toast({
                    title: data.emailSent === false ? "Rejected (Email Failed)" : "Success",
                    description:
                        data.emailSent === false
                            ? "Booking rejected, but the status email failed to send."
                            : "Booking rejected",
                    variant: data.emailSent === false ? "destructive" : "default",
                });
                setBookings(prev => prev.map(b =>
                    b.id === bookingId ? { ...b, status: "rejected" } : b
                ));
                fetchBookings();
            }
        } catch (error) {
            toast({
                title: "Error",
                description: "Failed to reject booking",
                variant: "destructive"
            });
        }
    };

    const handleDelete = async (bookingId: string) => {
        if (!confirm("Are you sure you want to permanently delete this booking? This cannot be undone.")) return;

        setDeletingBookingId(bookingId);
        try {
            const res = await fetch(`/api/bookings/${bookingId}`, {
                method: "DELETE",
            });

            if (res.ok) {
                toast({
                    title: "Deleted",
                    description: "Booking has been deleted",
                });
                setBookings(prev => prev.filter(b => b.id !== bookingId));
            } else {
                throw new Error("Failed to delete");
            }
        } catch (error) {
            toast({
                title: "Error",
                description: "Failed to delete booking",
                variant: "destructive",
            });
        } finally {
            setDeletingBookingId(null);
        }
    };

    const handleParseTicket = async () => {
        if (!ticketFile && !ticketText.trim()) {
            toast({ title: "Error", description: "Provide a PDF file or paste text", variant: "destructive" });
            return;
        }
        setParsingTicket(true);
        try {
            const formData = new FormData();
            if (ticketFile) formData.append("file", ticketFile);
            if (ticketText) formData.append("text", ticketText);

            const res = await fetch("/api/admin/parse-ticket", {
                method: "POST",
                body: formData,
            });
            const data = await res.json();
            if (res.ok) {
                setParsedPassengers(data.passengers);
                toast({ title: "Success", description: `Parsed ${data.passengers.length} passengers` });
            } else {
                toast({ title: "Error", description: data.error || "Failed to parse", variant: "destructive" });
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to parse ticket", variant: "destructive" });
        } finally {
            setParsingTicket(false);
        }
    };

    const handleAllotSeats = async () => {
        const allotments = parsedPassengers
            .filter(p => seatMappings[p.srNo])
            .map(p => ({
                bookingId: seatMappings[p.srNo],
                seatNumber: p.seatNumber,
                name: p.name,
                age: p.age
            }));

        if (allotments.length === 0) {
            toast({ title: "Error", description: "Please map at least one passenger to a booking", variant: "destructive" });
            return;
        }

        setAllottingSeats(true);
        try {
            const res = await fetch("/api/bookings/allot-seats", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tripId: params.id,
                    allotments
                })
            });
            const data = await res.json();
            if (res.ok) {
                toast({ title: "Success", description: data.message });
                setShowAllotSeats(false);
                setParsedPassengers([]);
                setSeatMappings({});
                setTicketFile(null);
                setTicketText("");
                fetchBookings(); // refresh list
            } else {
                toast({ title: "Error", description: data.error || "Failed to allot", variant: "destructive" });
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to allot seats", variant: "destructive" });
        } finally {
            setAllottingSeats(false);
        }
    };

    const updatePassenger = (srNo: number, field: string, value: any) => {
        setParsedPassengers(prev => prev.map(p => p.srNo === srNo ? { ...p, [field]: value } : p));
    };

    const getVisibleEmailTargets = (mode: "both" | "confirmed" | "remaining") =>
        bookings.filter((b) => {
            const kind = getEmailTargetKind(b);
            if (!kind || !b.email) return false;
            return mode === "both" ? true : kind === mode;
        });

    const openSendEmailDialog = (initialMode: "both" | "confirmed" | "remaining" = "both") => {
        setEmailMode(initialMode);
        const visible = getVisibleEmailTargets(initialMode);
        const preselected = new Set<string>();
        visible.forEach((b) => {
            const kind = getEmailTargetKind(b);
            const alreadySent =
                kind === "confirmed" ? Boolean(b.confirmationEmailSentAt) : Boolean(b.reminderEmailSentAt);
            const isTinyTestAmount = kind === "remaining" && (Number(b.amountPaid) || 0) <= 1;
            if (!alreadySent && !isTinyTestAmount) {
                preselected.add(b.id);
            }
        });
        setSelectedEmailIds(preselected);
        setShowSendEmails(true);
    };

    const handleSendEmails = async () => {
        if (selectedEmailIds.size === 0) {
            toast({ title: "No recipients selected", description: "Select at least one traveler.", variant: "destructive" });
            return;
        }
        setSendingEmails(true);
        try {
            const res = await fetch(`/api/trips/${params.id}/send-emails`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    mode: emailMode,
                    bookingIds: Array.from(selectedEmailIds),
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || "Failed to send emails");
            }
            toast({
                title: "Emails Processed",
                description: `Sent: ${data.sentCount} | Failed: ${data.failedCount}`,
                variant: data.failedCount > 0 ? "destructive" : "default",
            });
            setShowSendEmails(false);
            await fetchBookings();
        } catch (err: any) {
            toast({
                title: "Email Dispatch Failed",
                description: err?.message || "Could not send emails",
                variant: "destructive",
            });
        } finally {
            setSendingEmails(false);
        }
    };

    const pendingBookings = bookings.filter(b => b.status === "pending");
    const confirmedBookings = bookings.filter(b => b.status === "confirmed");
    const registrationConfirmedBookings = bookings.filter(b => b.status === "registrationConfirmed");

    const adminRegisteredBookings = bookings.filter(b => b.status === 'admin_registered');
    const nonRejectedBookings = bookings.filter(b => b.status !== 'rejected');
    const totalCollected = nonRejectedBookings.reduce((sum, b: any) => sum + (b.amountPaid || 0), 0);
    const totalExpected = nonRejectedBookings.reduce((sum, b: any) => sum + (b.amount || 0), 0);
    const pendingAmount = totalExpected - totalCollected;

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-black text-white">
                <Loader2 className="w-8 h-8 animate-spin text-gold" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-black text-white p-8">
            <div className="max-w-7xl mx-auto space-y-8">
                <div className="flex items-center gap-4">
                    <Button
                        variant="ghost"
                        onClick={() => router.back()}
                        className="text-gray-400 hover:text-white"
                    >
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back
                    </Button>
                    <h1 className="text-3xl font-bold text-gold flex-1">Trip Bookings</h1>
                    <div className="flex flex-wrap gap-2">
                        <Button
                            onClick={() => openSendEmailDialog("both")}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                        >
                            <Mail className="w-4 h-4 mr-2" />
                            Send Trip Emails
                        </Button>
                        <Button onClick={() => setShowAllotSeats(true)} className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold">
                            🎟️ Allot Train Seats
                        </Button>
                        <Button
                            onClick={() => setShowAddBooking(true)}
                            className="bg-gold hover:bg-yellow-600 text-black font-semibold"
                        >
                            + Add Booking
                        </Button>
                    </div>
                </div>

                {/* Collection Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="rounded-xl bg-gradient-to-br from-green-500/20 to-green-600/5 border border-green-500/20 p-4">
                        <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">Total Collected</p>
                        <p className="text-2xl font-bold text-green-400 mt-1">₹{totalCollected.toLocaleString()}</p>
                        <p className="text-[11px] text-gray-500 mt-0.5">{nonRejectedBookings.length} bookings</p>
                    </div>
                    <div className="rounded-xl bg-gradient-to-br from-blue-500/20 to-blue-600/5 border border-blue-500/20 p-4">
                        <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">Total Expected</p>
                        <p className="text-2xl font-bold text-blue-400 mt-1">₹{totalExpected.toLocaleString()}</p>
                    </div>
                    <div className="rounded-xl bg-gradient-to-br from-amber-500/20 to-amber-600/5 border border-amber-500/20 p-4">
                        <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">Pending Amount</p>
                        <p className="text-2xl font-bold text-amber-400 mt-1">₹{pendingAmount.toLocaleString()}</p>
                    </div>
                    <div className="rounded-xl bg-gradient-to-br from-purple-500/20 to-purple-600/5 border border-purple-500/20 p-4">
                        <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">Status Breakdown</p>
                        <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
                            <span className="text-[11px] text-green-400">{confirmedBookings.length} confirmed</span>
                            <span className="text-[11px] text-amber-400">{registrationConfirmedBookings.length} registered</span>
                            <span className="text-[11px] text-blue-400">{adminRegisteredBookings.length} admin added</span>
                            <span className="text-[11px] text-yellow-400">{pendingBookings.length} pending</span>
                        </div>
                    </div>
                </div>

                <Tabs defaultValue="all" className="space-y-6">
                    <TabsList className="bg-white/5 border border-white/10 flex-wrap h-auto">
                        <TabsTrigger value="all" className="data-[state=active]:bg-gold data-[state=active]:text-black">
                            All ({bookings.length})
                        </TabsTrigger>
                        <TabsTrigger value="confirmed" className="data-[state=active]:bg-gold data-[state=active]:text-black">
                            Confirmed ({confirmedBookings.length})
                        </TabsTrigger>
                        <TabsTrigger value="pending" className="data-[state=active]:bg-gold data-[state=active]:text-black">
                            Pending ({pendingBookings.length})
                        </TabsTrigger>
                        <TabsTrigger value="registrationConfirmed" className="data-[state=active]:bg-gold data-[state=active]:text-black">
                            Registration Paid ({registrationConfirmedBookings.length})
                        </TabsTrigger>
                        <TabsTrigger value="admin_registered" className="data-[state=active]:bg-gold data-[state=active]:text-black">
                            Admin Registered ({adminRegisteredBookings.length})
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="all">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {bookings.map(booking => (
                                <BookingCard
                                    key={booking.id}
                                    booking={booking}
                                    type="all"
                                    onDelete={() => handleDelete(booking.id)}
                                />
                            ))}
                            {bookings.length === 0 && (
                                <p className="text-gray-400 col-span-full text-center py-12">No bookings found.</p>
                            )}
                        </div>
                    </TabsContent>

                    <TabsContent value="confirmed">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {confirmedBookings.map(booking => (
                                <BookingCard
                                    key={booking.id}
                                    booking={booking}
                                    type="confirmed"
                                    onDelete={() => handleDelete(booking.id)}
                                />
                            ))}
                            {confirmedBookings.length === 0 && (
                                <p className="text-gray-400 col-span-full text-center py-12">No confirmed bookings yet.</p>
                            )}
                        </div>
                    </TabsContent>

                    <TabsContent value="pending">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {pendingBookings.map(booking => (
                                <BookingCard
                                    key={booking.id}
                                    booking={booking}
                                    type="pending"
                                    onConfirm={() => setConfirmingBooking(booking)}
                                    onReject={() => handleReject(booking.id)}
                                    onDelete={() => handleDelete(booking.id)}
                                />
                            ))}
                            {pendingBookings.length === 0 && (
                                <p className="text-gray-400 col-span-full text-center py-12">No pending bookings.</p>
                            )}
                        </div>
                    </TabsContent>

                    <TabsContent value="registrationConfirmed">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {registrationConfirmedBookings.map(booking => (
                                <BookingCard
                                    key={booking.id}
                                    booking={booking}
                                    type="all"
                                    onDelete={() => handleDelete(booking.id)}
                                />
                            ))}
                            {registrationConfirmedBookings.length === 0 && (
                                <p className="text-gray-400 col-span-full text-center py-12">No registration-paid bookings.</p>
                            )}
                        </div>
                    </TabsContent>

                    <TabsContent value="admin_registered">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {adminRegisteredBookings.map(booking => (
                                <BookingCard
                                    key={booking.id}
                                    booking={booking}
                                    type="all"
                                    onDelete={() => handleDelete(booking.id)}
                                />
                            ))}
                            {adminRegisteredBookings.length === 0 && (
                                <p className="text-gray-400 col-span-full text-center py-12">No admin-registered bookings yet.</p>
                            )}
                        </div>
                    </TabsContent>
                </Tabs>
            </div>

            <Dialog open={!!confirmingBooking} onOpenChange={(open) => !open && setConfirmingBooking(null)}>
                <DialogContent className="bg-gray-900 border-white/10 text-white">
                    <DialogHeader>
                        <DialogTitle>Confirm Booking</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label>Participant Name</Label>
                            <div className="text-gray-300">{confirmingBooking?.fullName}</div>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="seat">Seat Number</Label>
                            <Input
                                id="seat"
                                value={seatNumber}
                                onChange={(e) => setSeatNumber(e.target.value)}
                                placeholder="e.g. A1, 12, etc."
                                className="bg-black/50 border-white/10 text-white"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setConfirmingBooking(null)} className="text-gray-400">
                            Cancel
                        </Button>
                        <Button
                            onClick={handleConfirm}
                            disabled={!seatNumber || processing}
                            className="bg-gold text-black hover:bg-yellow-600"
                        >
                            {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Confirm Booking"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <AddBookingDialog
                open={showAddBooking}
                onOpenChange={setShowAddBooking}
                fixedTripId={String(params.id)}
                onSuccess={() => fetchBookings()}
            />

            <Dialog open={showSendEmails} onOpenChange={setShowSendEmails}>
                <DialogContent className="bg-black border-white/10 text-white max-w-3xl max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Send Confirmation &amp; Balance Reminder Emails</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="flex flex-wrap gap-2">
                            {(
                                [
                                    { key: "both", label: "Both (Confirmed + Balance Due)" },
                                    { key: "confirmed", label: "Confirmed Only" },
                                    { key: "remaining", label: "Pay Remaining Only" },
                                ] as const
                            ).map((item) => (
                                <Button
                                    key={item.key}
                                    size="sm"
                                    variant={emailMode === item.key ? "default" : "outline"}
                                    onClick={() => openSendEmailDialog(item.key)}
                                    className={
                                        emailMode === item.key
                                            ? "bg-gold text-black hover:bg-yellow-600"
                                            : "border-white/15 text-gray-300"
                                    }
                                >
                                    {item.label}
                                </Button>
                            ))}
                        </div>

                        <div className="flex items-center justify-between text-xs text-gray-400">
                            <span>
                                Selected: <strong className="text-white">{selectedEmailIds.size}</strong> of{" "}
                                {getVisibleEmailTargets(emailMode).length} eligible travelers
                            </span>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setSelectedEmailIds(
                                            new Set(getVisibleEmailTargets(emailMode).map((b) => b.id))
                                        )
                                    }
                                    className="text-gold hover:underline"
                                >
                                    Select All
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedEmailIds(new Set())}
                                    className="text-gray-400 hover:underline"
                                >
                                    Clear
                                </button>
                            </div>
                        </div>

                        <div className="divide-y divide-white/10 border border-white/10 rounded-lg max-h-[380px] overflow-y-auto">
                            {getVisibleEmailTargets(emailMode).map((b) => {
                                const kind = getEmailTargetKind(b);
                                const amount = Number(b.amount) || 0;
                                const paid = Number(b.amountPaid) || 0;
                                const remaining = Math.max(0, amount - paid);
                                const checked = selectedEmailIds.has(b.id);
                                const sentAt =
                                    kind === "confirmed" ? b.confirmationEmailSentAt : b.reminderEmailSentAt;

                                return (
                                    <label
                                        key={b.id}
                                        className="flex items-center justify-between gap-3 p-3 hover:bg-white/5 cursor-pointer"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={(e) => {
                                                    const next = new Set(selectedEmailIds);
                                                    if (e.target.checked) next.add(b.id);
                                                    else next.delete(b.id);
                                                    setSelectedEmailIds(next);
                                                }}
                                                className="h-4 w-4 accent-amber-500 shrink-0"
                                            />
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="font-medium text-sm text-white truncate">
                                                        {b.fullName}
                                                    </span>
                                                    {paid <= 1 && kind === "remaining" && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30">
                                                            ₹{paid} test?
                                                        </span>
                                                    )}
                                                    {sentAt && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-gray-300">
                                                            Sent {new Date(sentAt).toLocaleDateString()}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-gray-400 truncate">{b.email}</p>
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                            {kind === "confirmed" ? (
                                                <span className="text-xs px-2 py-1 rounded bg-green-500/20 text-green-400 border border-green-500/30">
                                                    Confirmation ✓
                                                </span>
                                            ) : (
                                                <span className="text-xs px-2 py-1 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                                                    Pay ₹{remaining.toLocaleString("en-IN")}
                                                </span>
                                            )}
                                        </div>
                                    </label>
                                );
                            })}
                            {getVisibleEmailTargets(emailMode).length === 0 && (
                                <p className="p-6 text-center text-sm text-gray-400">
                                    No eligible bookings in this filter.
                                </p>
                            )}
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setShowSendEmails(false)} className="text-gray-400">
                            Cancel
                        </Button>
                        <Button
                            onClick={handleSendEmails}
                            disabled={sendingEmails || selectedEmailIds.size === 0}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                        >
                            {sendingEmails ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                    Sending...
                                </>
                            ) : (
                                `Send ${selectedEmailIds.size} Email${selectedEmailIds.size === 1 ? "" : "s"}`
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={showAllotSeats} onOpenChange={setShowAllotSeats}>
                <DialogContent className="bg-black border-white/10 text-white max-w-4xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Allot Train Seats</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <Label className="text-gray-400">Upload Ticket PDF</Label>
                                <Input
                                    type="file"
                                    accept="application/pdf"
                                    onChange={(e) => setTicketFile(e.target.files?.[0] || null)}
                                    className="bg-white/5 border-white/10 text-white mt-1"
                                />
                            </div>
                            <div>
                                <Label className="text-gray-400">Or Paste Ticket Text</Label>
                                <textarea
                                    className="w-full mt-1 px-3 py-2 rounded-md bg-white/5 border border-white/10 text-white h-24 resize-none"
                                    placeholder="Paste PNR/Passenger details..."
                                    value={ticketText}
                                    onChange={(e) => setTicketText(e.target.value)}
                                />
                            </div>
                        </div>
                        <Button onClick={handleParseTicket} disabled={parsingTicket} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white">
                            {parsingTicket ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                            Parse Ticket
                        </Button>

                        {parsedPassengers.length > 0 && (
                            <div className="mt-6 border border-white/10 rounded-md overflow-hidden">
                                <table className="w-full text-sm text-left text-gray-300">
                                    <thead className="text-xs text-gray-400 uppercase bg-white/5 border-b border-white/10">
                                        <tr>
                                            <th className="px-4 py-3">Sr</th>
                                            <th className="px-4 py-3">Name</th>
                                            <th className="px-4 py-3 w-16">Age</th>
                                            <th className="px-4 py-3">Seat No</th>
                                            <th className="px-4 py-3">Assign To Booking</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {parsedPassengers.map((p) => (
                                            <tr key={p.srNo} className="border-b border-white/5 last:border-0 hover:bg-white/5">
                                                <td className="px-4 py-2">{p.srNo}</td>
                                                <td className="px-4 py-2">
                                                    <Input value={p.name} onChange={(e) => updatePassenger(p.srNo, 'name', e.target.value)} className="h-8 bg-transparent border-white/10" />
                                                </td>
                                                <td className="px-4 py-2">
                                                    <Input type="number" value={p.age} onChange={(e) => updatePassenger(p.srNo, 'age', parseInt(e.target.value))} className="h-8 bg-transparent border-white/10 w-16 px-2" />
                                                </td>
                                                <td className="px-4 py-2">
                                                    <Input value={p.seatNumber} onChange={(e) => updatePassenger(p.srNo, 'seatNumber', e.target.value)} className="h-8 bg-transparent border-white/10" />
                                                </td>
                                                <td className="px-4 py-2">
                                                    <select
                                                        value={seatMappings[p.srNo] || ""}
                                                        onChange={(e) => setSeatMappings(prev => ({ ...prev, [p.srNo]: e.target.value }))}
                                                        className="w-full h-8 px-2 rounded bg-black border border-white/10 text-white text-xs"
                                                    >
                                                        <option value="">-- Select Booking --</option>
                                                        {bookings
                                                            .filter(b => ['registrationConfirmed', 'pending', 'confirmed'].includes(b.status) && !b.seatNumber)
                                                            .map(b => (
                                                                <option key={b.id} value={b.id}>{b.fullName} ({b.status})</option>
                                                            ))}
                                                    </select>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setShowAllotSeats(false)} className="text-gray-400">
                            Cancel
                        </Button>
                        <Button
                            onClick={handleAllotSeats}
                            disabled={allottingSeats || parsedPassengers.length === 0}
                            className="bg-gold text-black hover:bg-yellow-600 font-semibold"
                        >
                            {allottingSeats ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                            Confirm Allotment
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function BookingCard({
    booking,
    type,
    onConfirm,
    onReject,
    onDelete
}: {
    booking: Booking;
    type: 'confirmed' | 'pending' | 'all';
    onConfirm?: () => void;
    onReject?: () => void;
    onDelete?: () => void;
}) {
    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'confirmed':
                return (
                    <div className="bg-green-500/20 text-green-400 text-xs px-2 py-1 rounded border border-green-500/30 flex items-center gap-1">
                        <Check className="w-3 h-3" /> Confirmed
                    </div>
                );
            case 'rejected':
                return (
                    <div className="bg-red-500/20 text-red-400 text-xs px-2 py-1 rounded border border-red-500/30 flex items-center gap-1">
                        <X className="w-3 h-3" /> Rejected
                    </div>
                );
            case 'registrationConfirmed':
                return (
                    <div className="bg-amber-500/20 text-amber-400 text-xs px-2 py-1 rounded border border-amber-500/30 flex items-center gap-1">
                        <Check className="w-3 h-3" /> Registration Confirmed
                    </div>
                );
            case 'admin_registered':
                return (
                    <div className="bg-blue-500/20 text-blue-400 text-xs px-2 py-1 rounded border border-blue-500/30 flex items-center gap-1">
                        <User className="w-3 h-3" /> Admin Registered
                    </div>
                );
            default:
                return (
                    <div className="bg-yellow-500/20 text-yellow-400 text-xs px-2 py-1 rounded border border-yellow-500/30 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> Pending
                    </div>
                );
        }
    };

    return (
        <Card className="bg-white/5 border-white/10 overflow-hidden">
            <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                    <CardTitle className="text-lg font-semibold text-white truncate">
                        {booking.fullName}
                    </CardTitle>
                    {type === 'all' ? (
                        getStatusBadge(booking.status)
                    ) : (
                        type === 'confirmed' && booking.seatNumber && (
                            <div className="bg-green-500/20 text-green-400 text-xs px-2 py-1 rounded border border-green-500/30">
                                Seat: {booking.seatNumber}
                            </div>
                        )
                    )}
                </div>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-gray-300">
                <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-gold" />
                    <span className="truncate">{booking.email}</span>
                </div>
                <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-gold" />
                    <span>{booking.mobileNo}</span>
                </div>
                <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-gold" />
                    <span>{new Date(booking.createdAt).toLocaleDateString()}</span>
                </div>
                {(() => {
                    const aadhaarState = getAadhaarUploadState(booking);
                    const declState = getDeclarationState(booking);
                    return (
                        <div className="space-y-1.5">
                            <div className="flex items-center gap-2">
                                <Shield className={`w-4 h-4 ${aadhaarState === 'complete' ? 'text-green-400' : aadhaarState === 'partial' ? 'text-amber-400' : 'text-gray-500'}`} />
                                <span className={`text-xs font-medium ${aadhaarState === 'complete' ? 'text-green-400' : aadhaarState === 'partial' ? 'text-amber-400' : 'text-gray-400'}`}>
                                    {aadhaarState === 'complete'
                                        ? 'Aadhaar: Both Sides Uploaded'
                                        : aadhaarState === 'partial'
                                            ? 'Aadhaar: 1 Side Only'
                                            : 'Aadhaar: Pending'}
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <FileText className={`w-4 h-4 ${
                                    declState === 'verified'
                                        ? 'text-green-400'
                                        : declState === 'submitted'
                                            ? 'text-sky-400'
                                            : declState === 'rejected'
                                                ? 'text-red-400'
                                                : 'text-gray-500'
                                }`} />
                                <span className={`text-xs font-medium ${
                                    declState === 'verified'
                                        ? 'text-green-400'
                                        : declState === 'submitted'
                                            ? 'text-sky-400'
                                            : declState === 'rejected'
                                                ? 'text-red-400'
                                                : 'text-gray-400'
                                }`}>
                                    {declState === 'verified'
                                        ? 'Declaration: Verified ✓'
                                        : declState === 'submitted'
                                            ? 'Declaration: Submitted (PDF Saved)'
                                            : declState === 'rejected'
                                                ? 'Declaration: Resubmission Needed'
                                                : declState === 'photo_added'
                                                    ? 'Declaration: In Progress'
                                                    : 'Declaration: Mandatory'}
                                </span>
                                {booking.declarationPdfCopyId && (
                                    <a
                                        href={`/api/bookings/${encodeURIComponent(booking.id)}/declaration-pdf`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="ml-auto text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-gold/15 text-gold border border-gold/30 hover:bg-gold/25 transition-colors"
                                    >
                                        PDF
                                    </a>
                                )}
                            </div>
                            {(booking.lastEmailError ||
                                booking.confirmationEmailSentAt ||
                                booking.registrationEmailSentAt ||
                                booking.reminderEmailSentAt ||
                                booking.ticketEmailSentAt ||
                                booking.statusEmailSentAt) && (
                                <div className="flex items-center gap-2">
                                    <Mail className={`w-4 h-4 ${booking.lastEmailError ? 'text-red-400' : 'text-emerald-400'}`} />
                                    <span
                                        className={`text-xs font-medium ${booking.lastEmailError ? 'text-red-400' : 'text-emerald-400'}`}
                                        title={booking.lastEmailError || undefined}
                                    >
                                        {booking.lastEmailError
                                            ? `Email failed: ${booking.lastEmailError.slice(0, 42)}`
                                            : booking.confirmationEmailSentAt
                                                ? `Confirmation sent ${new Date(booking.confirmationEmailSentAt).toLocaleDateString()}`
                                                : booking.registrationEmailSentAt
                                                    ? `Registration sent ${new Date(booking.registrationEmailSentAt).toLocaleDateString()}`
                                                    : booking.ticketEmailSentAt
                                                        ? `Ticket sent ${new Date(booking.ticketEmailSentAt).toLocaleDateString()}`
                                                        : booking.reminderEmailSentAt
                                                            ? `Reminder sent ${new Date(booking.reminderEmailSentAt).toLocaleDateString()}`
                                                            : `Status email sent ${new Date(booking.statusEmailSentAt!).toLocaleDateString()}`}
                                    </span>
                                </div>
                            )}
                        </div>
                    );
                })()}
            </CardContent>
            <CardFooter className="flex gap-2 pt-3 border-t border-white/10 pt-2">
                <Link href={`/dashboard/bookings/${booking.id}`} className="flex-1">
                    <Button variant="outline" size="sm" className="w-full border-white/10 text-gray-300 hover:bg-white/5">
                        <User className="w-4 h-4 mr-2" />
                        View Details
                    </Button>
                </Link>

                {onDelete && (
                    <Button
                        size="sm"
                        onClick={onDelete}
                        className="bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30"
                    >
                        <Trash2 className="w-4 h-4" />
                    </Button>
                )}

                {type === 'pending' && (
                    <>
                        <Button
                            size="sm"
                            onClick={onConfirm}
                            className="bg-green-500/20 text-green-400 hover:bg-green-500/30 border border-green-500/30"
                        >
                            <Check className="w-4 h-4" />
                        </Button>
                        <Button
                            size="sm"
                            onClick={onReject}
                            className="bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30"
                        >
                            <X className="w-4 h-4" />
                        </Button>
                    </>
                )}
            </CardFooter>
        </Card>
    );
}
