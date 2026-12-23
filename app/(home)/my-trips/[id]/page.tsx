"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import BottomTabBar from "@/components/layout/BottomTabBar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import {
    Calendar,
    MapPin,
    CreditCard,
    CheckCircle2,
    User,
    Phone,
    Mail,
    Shield,
    IndianRupee,
    Clock,
    AlertCircle,
    XCircle,
    ArrowLeft,
    Check,
    X,
    Loader2,
    ShieldAlert,
    Upload,
    ExternalLink,
    FileText,
    Sparkles,
    FileCheck2
} from "lucide-react";
import { UploadAadhaarDialog } from "@/components/bookings/UploadAadhaarDialog";
import { TravelerDeclarationDialog } from "@/components/bookings/TravelerDeclarationDialog";
import {
    TripItinerarySection,
    type ItinerarySectionItem,
} from "@/components/trips/TripItinerarySection";
import { getAadhaarSides, getAadhaarUploadState } from "@/lib/aadhaar";
import { getDeclarationState, type DeclarationDetails } from "@/lib/declaration";

declare global {
    interface Window {
        Razorpay: any;
    }
}

interface Booking {
    id: string;
    tripId: string;
    fullName: string;
    email: string;
    mobileNo: string;
    aadhaarNo?: string;
    aadhaarImage?: string;
    aadhaarFrontImage?: string;
    aadhaarBackImage?: string;
    aadhaarUploadedAt?: string;
    amount: number;
    amountPaid?: number;
    paymentStatus?: "unpaid" | "partial" | "paid" | string;
    status: "pending" | "confirmed" | "rejected" | "registrationConfirmed" | "admin_registered" | string;
    seatNumber?: string;
    transportMode?: string;
    razorpayPaymentId?: string;
    razorpayOrderId?: string;
    createdAt?: string;
    passportPhotoUrl?: string;
    declarationDetails?: DeclarationDetails;
    signedDeclarationUrl?: string;
    signedDeclarationUploadedAt?: string;
    declarationStatus?: string;
    declarationAdminNote?: string;
    declarationVerifiedAt?: string;
}

interface Trip {
    id: string;
    title: string;
    destination: string;
    startDate: string;
    endDate: string;
    duration?: string;
    category?: string;
    images?: (string | { url: string })[];
    description?: string;
    included?: string[];
    notIncluded?: string[];
    itinerary?: ItinerarySectionItem[];
    registrationAmount?: number;
}

export default function MyTripDetailPage() {
    const params = useParams();
    const router = useRouter();
    const { data: session, status: authStatus } = useSession();

    const [booking, setBooking] = useState<Booking | null>(null);
    const [trip, setTrip] = useState<Trip | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [loadingPayment, setLoadingPayment] = useState<boolean>(false);
    const [aadhaarDialogOpen, setAadhaarDialogOpen] = useState<boolean>(false);
    const [declarationDialogOpen, setDeclarationDialogOpen] = useState<boolean>(false);

    const bookingId = Array.isArray(params?.id) ? params.id[0] : params?.id;

    useEffect(() => {
        if (authStatus === "unauthenticated") {
            setLoading(false);
            return;
        }

        if (authStatus === "authenticated" && bookingId) {
            fetchBookingAndTrip(bookingId);
        }
    }, [authStatus, bookingId]);

    const fetchBookingAndTrip = async (id: string) => {
        try {
            setLoading(true);
            setError(null);

            // Fetch booking details
            const bookingRes = await fetch(`/api/bookings/${id}`);
            if (!bookingRes.ok) {
                if (bookingRes.status === 404) {
                    setError("Booking not found");
                } else {
                    setError("Failed to fetch booking details");
                }
                setLoading(false);
                return;
            }

            const bookingData: Booking = await bookingRes.json();
            setBooking(bookingData);

            // Fetch trip details using tripId from booking
            if (bookingData.tripId) {
                const tripRes = await fetch(`/api/trips/${bookingData.tripId}`);
                if (tripRes.ok) {
                    const tripData: Trip = await tripRes.json();
                    setTrip(tripData);
                } else {
                    console.error("Failed to fetch trip details");
                }
            }
        } catch (err) {
            console.error("Error fetching trip detail data:", err);
            setError("An error occurred while loading your trip details");
        } finally {
            setLoading(false);
        }
    };

    const loadRazorpayScript = (): Promise<boolean> => {
        return new Promise((resolve) => {
            if (typeof window !== "undefined" && window.Razorpay) {
                resolve(true);
                return;
            }
            const script = document.createElement("script");
            script.src = "https://checkout.razorpay.com/v1/checkout.js";
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    };

    const handlePayRemaining = async () => {
        if (!booking || !trip) return;

        setLoadingPayment(true);
        try {
            const isLoaded = await loadRazorpayScript();
            if (!isLoaded) {
                toast({
                    title: "SDK Error",
                    description: "Failed to load Razorpay SDK. Please check your network connection.",
                    variant: "destructive",
                });
                setLoadingPayment(false);
                return;
            }

            const paidSoFar = booking.paymentStatus === "unpaid"
                ? (booking.amountPaid ?? 0)
                : (booking.amountPaid ?? trip.registrationAmount ?? 0);
            const remainingAmount = booking.amount - paidSoFar;

            if (remainingAmount <= 0) {
                toast({
                    title: "Notice",
                    description: "This booking is already fully paid.",
                });
                setLoadingPayment(false);
                return;
            }

            // Create Razorpay order
            const orderRes = await fetch("/api/razorpay/order", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    amount: remainingAmount,
                    tripId: booking.tripId,
                    bookingId: booking.id,
                }),
            });

            if (!orderRes.ok) {
                const orderError = await orderRes.json();
                throw new Error(orderError.error || "Failed to create payment order");
            }

            const orderData = await orderRes.json();

            const options = {
                key: orderData.keyId,
                amount: orderData.amount,
                currency: orderData.currency || "INR",
                name: "CONSOUL INDIA",
                description: `Remaining Payment for ${trip.title}`,
                order_id: orderData.orderId,
                handler: async function (response: any) {
                    try {
                        const verifyRes = await fetch(`/api/bookings/${booking.id}/pay-remaining`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                razorpayPaymentId: response.razorpay_payment_id,
                                razorpayOrderId: response.razorpay_order_id,
                                razorpaySignature: response.razorpay_signature,
                            }),
                        });

                        const verifyData = await verifyRes.json();
                        
                        if (verifyRes.ok) {
                            toast({
                                title: "Payment Successful!",
                                description: "Your trip is now fully paid.",
                            });
                            setBooking((prev) =>
                                prev
                                    ? {
                                        ...prev,
                                        paymentStatus: "paid",
                                        amountPaid: prev.amount,
                                        status: "confirmed",
                                        seatNumber: verifyData.data?.seatNumber || verifyData.seatNumber
                                    }
                                    : null
                            );
                        } else {
                            toast({
                                title: "Payment Verification Failed",
                                description: verifyData.error || "Failed to verify remaining payment",
                                variant: "destructive",
                            });
                        }
                    } catch (err: any) {
                        toast({
                            title: "Payment Error",
                            description: err.message || "An error occurred after payment",
                            variant: "destructive",
                        });
                    } finally {
                        setLoadingPayment(false);
                    }
                },
                modal: {
                    ondismiss: function () {
                        setLoadingPayment(false);
                    },
                },
                prefill: {
                    name: booking.fullName,
                    email: booking.email,
                    contact: booking.mobileNo,
                },
                config: {
                    display: {
                        blocks: {
                            utib: {
                                name: "UPI",
                                instruments: [
                                    { method: "upi" },
                                ],
                            },
                            other: {
                                name: "Other Payment Methods",
                                instruments: [
                                    { method: "card" },
                                    { method: "netbanking" },
                                    { method: "wallet" },
                                ],
                            },
                        },
                        sequence: ["block.utib", "block.other"],
                        preferences: {
                            show_default_blocks: false,
                        },
                    },
                },
                theme: {
                    color: "#D4AF37",
                },
            };

            const rzp = new window.Razorpay(options);
            rzp.open();
        } catch (err: any) {
            console.error("Error in pay remaining:", err);
            toast({
                title: "Payment Failed",
                description: err.message || "Something went wrong while initializing payment",
                variant: "destructive",
            });
            setLoadingPayment(false);
        }
    };

    const getHeroImage = (): string => {
        if (!trip || !trip.images || trip.images.length === 0) {
            return "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=2000&q=80";
        }
        const firstImg = trip.images[0];
        if (typeof firstImg === "string") return firstImg;
        if (typeof firstImg === "object" && firstImg.url) return firstImg.url;
        return "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=2000&q=80";
    };

    const formatDate = (dateStr?: string) => {
        if (!dateStr) return "N/A";
        try {
            return new Date(dateStr).toLocaleDateString("en-US", {
                weekday: "short",
                year: "numeric",
                month: "short",
                day: "numeric",
            });
        } catch {
            return dateStr;
        }
    };

    const tripImages: string[] = (trip?.images || [])
        .map((img) => (typeof img === "string" ? img : img?.url || ""))
        .filter(Boolean);

    const cardStyle = {
        backgroundColor: "var(--color-canvas-raised)",
        borderColor: "var(--color-border-subtle)",
        color: "var(--color-ink)",
    };

    // Render loading state
    if (authStatus === "loading" || loading) {
        return (
            <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] flex flex-col justify-between">
                <Header />
                <div className="container mx-auto px-4 py-28 flex flex-col items-center justify-center">
                    <Loader2 className="w-12 h-12 text-amber-500 animate-spin mb-4" />
                    <p className="text-[var(--color-ink-muted)] text-lg">Loading trip details...</p>
                </div>
                <BottomTabBar />
                <Footer />
            </div>
        );
    }

    // Render unauthenticated state
    if (authStatus === "unauthenticated") {
        return (
            <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] flex flex-col justify-between">
                <Header />
                <div className="container mx-auto px-4 py-28 text-center">
                    <div className="w-16 h-16 bg-[var(--color-canvas-raised)] rounded-full flex items-center justify-center mx-auto mb-4 border border-[var(--color-border-subtle)]">
                        <User className="w-8 h-8 text-amber-500" />
                    </div>
                    <h2 className="text-2xl font-bold text-[var(--color-ink)] mb-2">Authentication Required</h2>
                    <p className="text-[var(--color-ink-muted)] mb-6">Please log in to view your trip details.</p>
                    <Button
                        onClick={() => router.push("/auth/login")}
                        className="bg-amber-500 text-black hover:bg-amber-600 font-semibold px-6"
                    >
                        Log In
                    </Button>
                </div>
                <BottomTabBar />
                <Footer />
            </div>
        );
    }

    // Render error state
    if (error || !booking) {
        return (
            <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] flex flex-col justify-between">
                <Header />
                <div className="container mx-auto px-4 py-28 text-center">
                    <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500/30">
                        <AlertCircle className="w-8 h-8 text-red-500" />
                    </div>
                    <h2 className="text-2xl font-bold text-[var(--color-ink)] mb-2">{error || "Booking Not Found"}</h2>
                    <p className="text-[var(--color-ink-muted)] mb-6">We couldn't find the requested trip booking.</p>
                    <Link href="/my-trips">
                        <Button className="bg-amber-500 text-black hover:bg-amber-600 font-semibold px-6">
                            <ArrowLeft className="w-4 h-4 mr-2" />
                            Back to My Trips
                        </Button>
                    </Link>
                </div>
                <BottomTabBar />
                <Footer />
            </div>
        );
    }

    // Calculations for payment
    const paidAmount = booking.paymentStatus === "unpaid"
        ? (booking.amountPaid ?? 0)
        : (booking.amountPaid ?? (trip?.registrationAmount || 0));
    const remainingAmount = Math.max(0, booking.amount - paidAmount);
    const { frontUrl: aadhaarFrontUrl, backUrl: aadhaarBackUrl } = getAadhaarSides(booking);
    const aadhaarUploadState = getAadhaarUploadState(booking);
    const declarationState = getDeclarationState(booking);

    return (
        <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] pb-20 md:pb-0">
            <Header />

            {/* Hero Section */}
            <div className="relative min-h-[420px] md:min-h-[500px] w-full overflow-hidden flex flex-col justify-between">
                <img
                    src={getHeroImage()}
                    alt={trip?.title || "Trip Image"}
                    className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/45" />

                {/* Top Bar positioned below fixed <Header /> so nothing overlaps on mobile */}
                <div className="relative z-10 container mx-auto px-4 md:px-8 pt-20 md:pt-24 flex flex-wrap items-center justify-between gap-2.5">
                    <button
                        onClick={() => router.push("/my-trips")}
                        className="flex items-center gap-2 px-3.5 py-2 bg-black/60 hover:bg-black/80 text-white text-xs sm:text-sm font-medium rounded-full border border-white/15 backdrop-blur-sm transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Back to My Trips
                    </button>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                        {booking.status === "confirmed" && (
                            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600/90 text-white text-xs sm:text-sm font-semibold rounded-full border border-emerald-400/30 backdrop-blur-sm">
                                <CheckCircle2 className="w-4 h-4" />
                                Confirmed
                            </div>
                        )}
                        {booking.status === "registrationConfirmed" && (
                            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-500/90 text-black text-xs sm:text-sm font-bold rounded-full border border-amber-300/60 backdrop-blur-sm">
                                <CheckCircle2 className="w-4 h-4" />
                                Registration Confirmed
                            </div>
                        )}
                        {booking.status === "admin_registered" && (
                            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-sky-500/90 text-white text-xs sm:text-sm font-semibold rounded-full border border-sky-300/40 backdrop-blur-sm">
                                <CheckCircle2 className="w-4 h-4" />
                                Added by Admin
                            </div>
                        )}
                        {booking.status === "pending" && (
                            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-yellow-500/90 text-black text-xs sm:text-sm font-semibold rounded-full border border-yellow-300/50 backdrop-blur-sm">
                                <Clock className="w-4 h-4" />
                                Pending Confirmation
                            </div>
                        )}
                        {booking.status === "rejected" && (
                            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-red-600/90 text-white text-xs sm:text-sm font-semibold rounded-full border border-red-400/30 backdrop-blur-sm">
                                <XCircle className="w-4 h-4" />
                                Rejected
                            </div>
                        )}

                        {booking.status === "confirmed" && booking.seatNumber && (
                            <div className="px-3 py-1.5 bg-black/75 text-amber-300 text-xs font-mono rounded-full border border-amber-400/40 backdrop-blur-sm">
                                Seat: {booking.seatNumber}
                            </div>
                        )}
                    </div>
                </div>

                {/* Title Overlay */}
                <div className="relative z-10 container mx-auto px-4 md:px-8 pb-8 pt-12">
                    {trip?.category && (
                        <span className="inline-block px-3 py-1 bg-black/55 text-amber-300 border border-amber-400/40 text-xs font-semibold rounded-full mb-3 backdrop-blur-sm">
                            {trip.category}
                        </span>
                    )}
                    <h1
                        className="text-3xl md:text-5xl font-bold mb-3 leading-tight"
                        style={{ color: "#ffffff" }}
                    >
                        {trip?.title || "Trip Booking"}
                    </h1>
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-gray-200 text-sm md:text-base">
                        {trip?.destination && (
                            <div className="flex items-center gap-2">
                                <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                                <span>{trip.destination}</span>
                            </div>
                        )}
                        {trip?.duration && (
                            <div className="flex items-center gap-2">
                                <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                                <span>{trip.duration}</span>
                            </div>
                        )}
                        <div className="flex items-center gap-2">
                            <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>
                                Booking ID:{" "}
                                <span className="font-mono text-white break-all">{booking.id}</span>
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="container mx-auto px-4 py-8 md:py-12">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
                    {/* Left Column - Main Details & Itinerary */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Dates & Duration Card */}
                        <Card
                            className="bg-[var(--color-canvas-raised)] border border-[var(--color-border-subtle)] rounded-2xl p-5 sm:p-6 md:p-8 shadow-sm"
                            style={cardStyle}
                        >
                            <h2
                                className="text-2xl font-bold mb-6 flex items-center gap-2"
                                style={{ color: "var(--color-ink)" }}
                            >
                                <Calendar className="w-6 h-6 text-amber-500" />
                                Trip Overview
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="p-4 bg-[var(--color-canvas)] rounded-xl border border-[var(--color-border-subtle)]">
                                    <p className="text-xs text-[var(--color-ink-faint)] font-medium uppercase tracking-wider mb-1">Start Date</p>
                                    <p className="font-semibold text-lg text-[var(--color-ink)]">{formatDate(trip?.startDate)}</p>
                                </div>
                                <div className="p-4 bg-[var(--color-canvas)] rounded-xl border border-[var(--color-border-subtle)]">
                                    <p className="text-xs text-[var(--color-ink-faint)] font-medium uppercase tracking-wider mb-1">End Date</p>
                                    <p className="font-semibold text-lg text-[var(--color-ink)]">{formatDate(trip?.endDate)}</p>
                                </div>
                                {trip?.duration && (
                                    <div className="p-4 bg-[var(--color-canvas)] rounded-xl border border-[var(--color-border-subtle)]">
                                        <p className="text-xs text-[var(--color-ink-faint)] font-medium uppercase tracking-wider mb-1">Duration</p>
                                        <p className="font-semibold text-lg text-[var(--color-ink)]">{trip.duration}</p>
                                    </div>
                                )}
                                {booking.seatNumber && (
                                    <div className="p-4 bg-[var(--color-canvas)] rounded-xl border border-[var(--color-border-subtle)]">
                                        <p className="text-xs text-[var(--color-ink-faint)] font-medium uppercase tracking-wider mb-1">Assigned Seat</p>
                                        <p className="font-semibold text-lg text-amber-600 dark:text-amber-400 font-mono">{booking.seatNumber}</p>
                                    </div>
                                )}
                            </div>

                            {trip?.description && (
                                <div className="mt-6 pt-6 border-t border-[var(--color-border-subtle)]">
                                    <h3
                                        className="text-sm font-semibold uppercase tracking-wider mb-2"
                                        style={{ color: "var(--color-ink)" }}
                                    >
                                        Description
                                    </h3>
                                    <p className="text-[var(--color-ink-muted)] leading-relaxed">{trip.description}</p>
                                </div>
                            )}
                        </Card>

                        {/* Contiki-style Itinerary Section matching Explore Itinerary */}
                        {trip?.itinerary && trip.itinerary.length > 0 && (
                            <TripItinerarySection
                                itinerary={trip.itinerary}
                                tripImages={tripImages}
                                defaultExpandFirst
                            />
                        )}

                        {/* Included & Not Included Section */}
                        {((trip?.included && trip.included.length > 0) || (trip?.notIncluded && trip.notIncluded.length > 0)) && (
                            <Card
                                className="bg-[var(--color-canvas-raised)] border border-[var(--color-border-subtle)] rounded-2xl p-5 sm:p-6 md:p-8 shadow-sm"
                                style={cardStyle}
                            >
                                <h2
                                    className="text-2xl font-bold mb-6"
                                    style={{ color: "var(--color-ink)" }}
                                >
                                    Inclusions &amp; Exclusions
                                </h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {trip?.included && trip.included.length > 0 && (
                                        <div className="space-y-3">
                                            <h3 className="text-lg font-semibold flex items-center gap-2" style={{ color: "#16a34a" }}>
                                                <CheckCircle2 className="w-5 h-5" /> What&apos;s Included
                                            </h3>
                                            <ul className="space-y-2">
                                                {trip.included.map((inc, idx) => (
                                                    <li key={idx} className="flex items-start gap-2 text-sm text-[var(--color-ink)]">
                                                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                                                        <span>{inc}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    {trip?.notIncluded && trip.notIncluded.length > 0 && (
                                        <div className="space-y-3">
                                            <h3 className="text-lg font-semibold flex items-center gap-2" style={{ color: "#dc2626" }}>
                                                <XCircle className="w-5 h-5" /> What&apos;s Not Included
                                            </h3>
                                            <ul className="space-y-2">
                                                {trip.notIncluded.map((exc, idx) => (
                                                    <li key={idx} className="flex items-start gap-2 text-sm text-[var(--color-ink-muted)]">
                                                        <X className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                                                        <span>{exc}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            </Card>
                        )}
                    </div>

                    {/* Right Column - Payment & Traveler Info */}
                    <div className="space-y-6">
                        {/* Payment Section */}
                        <Card
                            className="bg-[var(--color-canvas-raised)] border border-[var(--color-border-subtle)] rounded-2xl p-6 shadow-sm"
                            style={cardStyle}
                        >
                            <h2
                                className="text-xl font-bold mb-6 flex items-center gap-2"
                                style={{ color: "var(--color-ink)" }}
                            >
                                <CreditCard className="w-5 h-5 text-amber-500" />
                                Payment Details
                            </h2>

                            <div className="space-y-5">
                                {/* Payment Status Banner */}
                                {booking.paymentStatus === "partial" && (
                                    <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-2">
                                        <div className="flex items-center justify-between text-green-600 dark:text-green-400 font-semibold text-sm">
                                            <span className="flex items-center gap-1.5">
                                                <CheckCircle2 className="w-4 h-4" /> Registration Paid ✓
                                            </span>
                                            <span>₹{paidAmount.toLocaleString()}</span>
                                        </div>
                                        <div className="flex items-center justify-between text-muted-foreground text-sm font-medium">
                                            <span>Total Amount:</span>
                                            <span className="text-foreground font-semibold">₹{booking.amount.toLocaleString()}</span>
                                        </div>
                                        <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 font-bold text-base pt-2 border-t border-amber-500/20">
                                            <span>Remaining Due:</span>
                                            <span>₹{remainingAmount.toLocaleString()}</span>
                                        </div>

                                        {/* Pay Remaining Gold Button */}
                                        <Button
                                            onClick={handlePayRemaining}
                                            disabled={loadingPayment}
                                            className="w-full mt-3 bg-foreground hover:bg-foreground/90 text-background font-bold py-3 text-base rounded-xl transition-colors shadow-sm"
                                        >
                                            {loadingPayment ? (
                                                <span className="flex items-center gap-2">
                                                    <Loader2 className="w-4 h-4 animate-spin" /> Processing...
                                                </span>
                                            ) : (
                                                <span className="flex items-center justify-center gap-2">
                                                    <IndianRupee className="w-4 h-4" /> Pay Remaining ₹{remainingAmount.toLocaleString()}
                                                </span>
                                            )}
                                        </Button>
                                    </div>
                                )}

                                {booking.paymentStatus === "paid" && (
                                    <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-xl space-y-2">
                                        <div className="flex items-center gap-2 text-green-600 dark:text-green-400 font-bold text-lg">
                                            <CheckCircle2 className="w-5 h-5" />
                                            <span>Fully Paid ✓</span>
                                        </div>
                                        <div className="flex items-center justify-between text-muted-foreground text-sm pt-2 border-t border-green-500/20">
                                            <span>Total Amount Paid:</span>
                                            <span className="text-foreground font-semibold">₹{booking.amount.toLocaleString()}</span>
                                        </div>
                                    </div>
                                )}

                                {booking.paymentStatus !== "partial" && booking.paymentStatus !== "paid" && (
                                    <div className="p-4 bg-muted/40 border border-border rounded-xl space-y-3">
                                        <div className="flex items-center justify-between text-muted-foreground text-sm">
                                            <span>Booking Amount:</span>
                                            <span className="text-foreground font-semibold">₹{booking.amount.toLocaleString()}</span>
                                        </div>
                                        {paidAmount > 0 && (
                                            <div className="flex items-center justify-between text-green-600 dark:text-green-400 text-sm">
                                                <span>Paid So Far:</span>
                                                <span>₹{paidAmount.toLocaleString()}</span>
                                            </div>
                                        )}
                                        <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 font-bold text-base pt-2 border-t border-border">
                                            <span>Amount Due:</span>
                                            <span>₹{remainingAmount.toLocaleString()}</span>
                                        </div>
                                        {remainingAmount > 0 && booking.status !== "rejected" && (
                                            <Button
                                                onClick={handlePayRemaining}
                                                disabled={loadingPayment}
                                                className="w-full mt-2 bg-foreground hover:bg-foreground/90 text-background font-bold py-3 text-base rounded-xl transition-colors shadow-sm"
                                            >
                                                {loadingPayment ? (
                                                    <span className="flex items-center gap-2">
                                                        <Loader2 className="w-4 h-4 animate-spin" /> Processing...
                                                    </span>
                                                ) : (
                                                    <span className="flex items-center justify-center gap-2">
                                                        <IndianRupee className="w-4 h-4" /> Pay Now ₹{remainingAmount.toLocaleString()}
                                                    </span>
                                                )}
                                            </Button>
                                        )}
                                    </div>
                                )}

                                {/* Payment Breakdown info */}
                                <div className="space-y-3 pt-4 border-t border-border text-sm">
                                    <div className="flex justify-between text-muted-foreground">
                                        <span>Trip Fee</span>
                                        <span className="text-foreground font-semibold">₹{booking.amount.toLocaleString()}</span>
                                    </div>

                                    {booking.razorpayPaymentId && (
                                        <div className="pt-2 border-t border-border">
                                            <span className="text-xs text-muted-foreground block mb-1">Razorpay Payment ID</span>
                                            <span className="font-mono text-xs text-foreground break-all bg-muted/40 p-2 rounded block border border-border">
                                                {booking.razorpayPaymentId}
                                            </span>
                                        </div>
                                    )}

                                    {booking.createdAt && (
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground pt-2">
                                            <Calendar className="w-3.5 h-3.5 text-amber-500" />
                                            <span>Booked on {formatDate(booking.createdAt)}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </Card>

                        {/* Aadhaar Verification (Both Sides) */}
                        <Card
                            className="bg-[var(--color-canvas-raised)] border border-[var(--color-border-subtle)] rounded-2xl p-6 shadow-sm space-y-4"
                            style={cardStyle}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <h2 className="text-xl font-bold flex items-center gap-2" style={{ color: "var(--color-ink)" }}>
                                    <Shield className="w-5 h-5 text-orange-500" />
                                    Aadhaar (Both Sides)
                                </h2>
                                <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                                    aadhaarUploadState === "complete"
                                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                        : aadhaarUploadState === "partial"
                                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                                            : "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30"
                                }`}>
                                    {aadhaarUploadState === "complete"
                                        ? "Uploaded ✓"
                                        : aadhaarUploadState === "partial"
                                            ? "Back Pending"
                                            : "Pending"}
                                </span>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    { label: "Front Side", url: aadhaarFrontUrl },
                                    { label: "Back Side", url: aadhaarBackUrl },
                                ].map((item) => (
                                    <div key={item.label} className="space-y-1.5">
                                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                            {item.label}
                                        </p>
                                        {item.url ? (
                                            <a
                                                href={item.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="group relative block h-24 rounded-xl border border-border bg-muted/30 overflow-hidden"
                                            >
                                                <img
                                                    src={item.url}
                                                    alt={`Aadhaar ${item.label}`}
                                                    className="w-full h-full object-contain p-1"
                                                />
                                                <span className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1 text-white text-xs font-semibold">
                                                    <ExternalLink className="w-3.5 h-3.5" />
                                                    View
                                                </span>
                                            </a>
                                        ) : (
                                            <div className="h-24 rounded-xl border border-dashed border-border bg-muted/20 flex items-center justify-center text-xs text-muted-foreground">
                                                Not uploaded
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>

                            {booking.status !== "rejected" && (
                                <button
                                    type="button"
                                    onClick={() => setAadhaarDialogOpen(true)}
                                    className={
                                        aadhaarUploadState === "complete"
                                            ? "w-full font-semibold py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2 text-sm cursor-pointer bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35"
                                            : "group/aadhaar relative w-full rounded-xl p-[1px] bg-gradient-to-r from-amber-300 via-yellow-500 to-orange-500 shadow-lg shadow-amber-500/20 hover:shadow-amber-500/35 transition-all cursor-pointer"
                                    }
                                >
                                    {aadhaarUploadState === "complete" ? (
                                        <>
                                            <Upload className="w-4 h-4" />
                                            Update Aadhaar (Both Sides)
                                        </>
                                    ) : (
                                        <span className="w-full bg-zinc-950 group-hover/aadhaar:bg-zinc-900 text-amber-200 font-semibold py-2.5 px-4 rounded-[11px] flex items-center justify-between gap-2 text-sm transition-colors">
                                            <span className="flex items-center gap-2">
                                                <Sparkles className="w-4 h-4 text-amber-400" />
                                                <span>Upload Aadhaar Card (Both Sides)</span>
                                            </span>
                                            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300">
                                                Verify ID
                                            </span>
                                        </span>
                                    )}
                                </button>
                            )}
                        </Card>

                        {/* Traveler Declaration (Optional Safety & Indemnity Undertaking) */}
                        {booking.status !== "rejected" && (
                            <Card
                                className="bg-[var(--color-canvas-raised)] border border-[var(--color-border-subtle)] rounded-2xl p-6 shadow-sm space-y-4"
                                style={cardStyle}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <h2 className="text-lg font-bold flex items-center gap-2" style={{ color: "var(--color-ink)" }}>
                                        <FileText className="w-5 h-5 text-amber-500" />
                                        Traveler Declaration
                                    </h2>
                                    <span
                                        className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                                            declarationState === "verified"
                                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                                : declarationState === "submitted"
                                                    ? "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30"
                                                    : declarationState === "rejected"
                                                        ? "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30"
                                                        : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                                        }`}
                                    >
                                        {declarationState === "verified"
                                            ? "Verified ✓"
                                            : declarationState === "submitted"
                                                ? "Checking"
                                                : declarationState === "rejected"
                                                    ? "Re-upload"
                                                    : "Optional"}
                                    </span>
                                </div>

                                <p className="text-xs text-muted-foreground leading-relaxed">
                                    Self-declaration for unforeseen circumstances, mishappenings & natural calamities — with your Aadhaar on top, pasted passport photo, printable PDF, and manual signature upload.
                                </p>

                                <div className="space-y-2 text-xs">
                                    <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--color-canvas)] border border-[var(--color-border-subtle)]">
                                        <span className="text-[var(--color-ink-muted)]">1. Aadhaar on Top</span>
                                        <span className={aadhaarUploadState !== "missing" ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-amber-600 dark:text-amber-400 font-semibold"}>
                                            {aadhaarUploadState !== "missing" ? "Attached ✓" : "Upload First"}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--color-canvas)] border border-[var(--color-border-subtle)]">
                                        <span className="text-[var(--color-ink-muted)]">2. Details &amp; Passport Photo</span>
                                        <span className={booking.passportPhotoUrl ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-[var(--color-ink-faint)]"}>
                                            {booking.passportPhotoUrl ? "Pasted ✓" : "Paste Inside"}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--color-canvas)] border border-[var(--color-border-subtle)]">
                                        <span className="text-[var(--color-ink-muted)]">3. Signed Printout</span>
                                        <span className={
                                            declarationState === "verified"
                                                ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                                                : declarationState === "submitted"
                                                    ? "text-sky-600 dark:text-sky-400 font-semibold"
                                                    : declarationState === "rejected"
                                                        ? "text-red-600 dark:text-red-400 font-semibold"
                                                        : "text-[var(--color-ink-faint)]"
                                        }>
                                            {declarationState === "verified"
                                                ? "Verified ✓"
                                                : declarationState === "submitted"
                                                    ? "Submitted"
                                                    : declarationState === "rejected"
                                                        ? "Needs Re-upload"
                                                        : "Optional Upload"}
                                        </span>
                                    </div>
                                </div>

                                <Button
                                    type="button"
                                    onClick={() => setDeclarationDialogOpen(true)}
                                    className="w-full font-bold py-3 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:brightness-105 text-black shadow-md flex items-center justify-center gap-2"
                                >
                                    <FileCheck2 className="w-4 h-4" />
                                    {declarationState === "verified" || declarationState === "submitted"
                                        ? "View Declaration & Signed Copy"
                                        : aadhaarUploadState === "missing"
                                            ? "Generate Declaration (After Aadhaar)"
                                            : booking.passportPhotoUrl
                                                ? "Download PDF & Upload Signed"
                                                : "Open Declaration & Paste Photo"}
                                </Button>
                            </Card>
                        )}

                        {/* Traveler Information */}
                        <Card
                            className="bg-[var(--color-canvas-raised)] border border-[var(--color-border-subtle)] rounded-2xl p-6 shadow-sm"
                            style={cardStyle}
                        >
                            <h2 className="text-xl font-bold mb-6 flex items-center gap-2" style={{ color: "var(--color-ink)" }}>
                                <User className="w-5 h-5 text-amber-500" />
                                Traveler Information
                            </h2>

                            <div className="space-y-4">
                                <div className="flex items-start gap-3">
                                    <User className="w-4 h-4 text-amber-500 mt-1 shrink-0" />
                                    <div>
                                        <p className="text-xs text-[var(--color-ink-faint)] font-medium uppercase tracking-wider">Full Name</p>
                                        <p className="font-semibold text-[var(--color-ink)]">{booking.fullName}</p>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <Mail className="w-4 h-4 text-amber-500 mt-1 shrink-0" />
                                    <div>
                                        <p className="text-xs text-[var(--color-ink-faint)] font-medium uppercase tracking-wider">Email Address</p>
                                        <p className="font-semibold text-[var(--color-ink)] break-all">{booking.email}</p>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <Phone className="w-4 h-4 text-amber-500 mt-1 shrink-0" />
                                    <div>
                                        <p className="text-xs text-[var(--color-ink-faint)] font-medium uppercase tracking-wider">Mobile Number</p>
                                        <p className="font-semibold text-[var(--color-ink)]">{booking.mobileNo}</p>
                                    </div>
                                </div>

                                {booking.aadhaarNo && (
                                    <div className="flex items-start gap-3">
                                        <Shield className="w-4 h-4 text-amber-500 mt-1 shrink-0" />
                                        <div>
                                            <p className="text-xs text-[var(--color-ink-faint)] font-medium uppercase tracking-wider">Aadhaar Number</p>
                                            <p className="font-mono text-[var(--color-ink)]">XXXX-XXXX-{booking.aadhaarNo.slice(-4)}</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </Card>

                        {/* Refund Policy Card */}
                        <Card
                            className="border rounded-2xl p-5 space-y-2"
                            style={{
                                backgroundColor: "rgba(245, 158, 11, 0.08)",
                                borderColor: "rgba(245, 158, 11, 0.28)",
                                color: "var(--color-ink)",
                            }}
                        >
                            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-semibold text-sm">
                                <ShieldAlert className="w-4 h-4" />
                                <span>Cancellation &amp; Refund Policy</span>
                            </div>
                            <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">
                                Cancellations between <strong className="text-amber-600 dark:text-amber-400">15 to 10 days</strong> prior to departure receive <strong className="text-amber-600 dark:text-amber-400">10% refund</strong> of registration fee. Cancellations <strong className="text-[var(--color-ink)]">under 10 days</strong> are strictly non-refundable.
                            </p>
                            <div className="pt-1">
                                <Link href="/refund-policy" className="text-amber-600 dark:text-amber-400 text-xs hover:underline font-semibold inline-block">
                                    View Full Refund Policy →
                                </Link>
                            </div>
                        </Card>

                        {/* Support Card */}
                        <Card
                            className="bg-[var(--color-canvas-raised)] border border-[var(--color-border-subtle)] rounded-2xl p-6 text-center shadow-sm"
                            style={cardStyle}
                        >
                            <h3 className="text-lg font-bold mb-2" style={{ color: "var(--color-ink)" }}>Need Assistance?</h3>
                            <p className="text-xs text-[var(--color-ink-muted)] mb-4">
                                Have questions about your booking or itinerary? Contact our support team.
                            </p>
                            <Link href="/contact">
                                <Button variant="outline" className="w-full border-[var(--color-border-subtle)] text-[var(--color-ink)] hover:bg-[var(--color-border-subtle)]/40">
                                    Contact Support
                                </Button>
                            </Link>
                        </Card>
                    </div>
                </div>
            </div>

            <BottomTabBar />
            <Footer />

            <UploadAadhaarDialog
                open={aadhaarDialogOpen}
                onOpenChange={setAadhaarDialogOpen}
                bookingId={booking.id}
                tripTitle={trip?.title}
                travelerName={booking.fullName}
                initialAadhaarNo={booking.aadhaarNo || ""}
                initialFrontUrl={aadhaarFrontUrl}
                initialBackUrl={aadhaarBackUrl}
                onSuccess={(updated) => {
                    const shouldPromptDeclaration = !booking.signedDeclarationUrl;
                    setBooking((prev) =>
                        prev
                            ? {
                                ...prev,
                                aadhaarNo: updated.aadhaarNo || prev.aadhaarNo,
                                aadhaarImage: updated.aadhaarImage,
                                aadhaarFrontImage: updated.aadhaarFrontImage,
                                aadhaarBackImage: updated.aadhaarBackImage,
                                aadhaarUploadedAt: updated.aadhaarUploadedAt,
                            }
                            : null
                    );
                    if (shouldPromptDeclaration) {
                        setDeclarationDialogOpen(true);
                    }
                }}
            />

            <TravelerDeclarationDialog
                open={declarationDialogOpen}
                onOpenChange={setDeclarationDialogOpen}
                booking={booking}
                trip={trip}
                onRequestAadhaarUpload={() => setAadhaarDialogOpen(true)}
                onSuccess={(updated) => {
                    setBooking((prev) =>
                        prev
                            ? {
                                ...prev,
                                passportPhotoUrl: updated.passportPhotoUrl,
                                declarationDetails: updated.declarationDetails,
                                signedDeclarationUrl: updated.signedDeclarationUrl,
                                signedDeclarationUploadedAt: updated.signedDeclarationUploadedAt,
                                declarationStatus: updated.declarationStatus,
                                declarationAdminNote: updated.declarationAdminNote,
                                declarationVerifiedAt: updated.declarationVerifiedAt,
                            }
                            : null
                    );
                }}
            />
        </div>
    );
}
