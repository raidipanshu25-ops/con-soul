"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/frontend/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/frontend/components/ui/card";
import { Label } from "@/frontend/components/ui/label";
import { Input } from "@/frontend/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/frontend/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/frontend/components/ui/select";
import { toast } from "@/frontend/hooks/use-toast";
import { Loader2, ArrowLeft, Check, X, ExternalLink, Edit, Trash2, Upload, Shield, FileText, FileCheck2, Download } from "lucide-react";
import Image from "next/image";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/frontend/components/ui/alert-dialog";
import { UploadAadhaarDialog } from "@/frontend/components/bookings/UploadAadhaarDialog";
import { getAadhaarSides, getAadhaarUploadState } from "@/frontend/lib/aadhaar";
import { getDeclarationState, type DeclarationDetails } from "@/frontend/lib/declaration";

interface BookingDetail {
    id: string;
    tripId: string;
    fullName: string;
    email: string;
    mobileNo: string;
    aadhaarNo: string;
    aadhaarImage?: string;
    aadhaarFrontImage?: string;
    aadhaarBackImage?: string;
    aadhaarUploadedAt?: string;
    // Razorpay payment fields
    razorpayPaymentId?: string;
    razorpayOrderId?: string;
    remainingRazorpayPaymentId?: string;
    paymentStatus?: string;
    // Legacy manual payment fields (for old bookings)
    paymentrefno?: string;
    paymentScreenshot?: string;
    status: 'pending' | 'confirmed' | 'rejected' | 'registrationConfirmed' | 'admin_registered';
    seatNumber?: string;
    createdAt: string;
    amount?: number;
    amountPaid?: number;
    transportMode?: string;
    passportPhotoUrl?: string;
    travelerSignatureUrl?: string;
    declarationDetails?: DeclarationDetails;
    signedDeclarationUrl?: string;
    signedDeclarationUploadedAt?: string;
    declarationPdfCopyId?: string;
    declarationPdfSavedAt?: string;
    declarationPdfFilename?: string;
    declarationPdfSize?: number;
    declarationSubmittedAt?: string;
    declarationStatus?: string;
    declarationAdminNote?: string;
    declarationVerifiedAt?: string;
    confirmationEmailSentAt?: string;
    registrationEmailSentAt?: string;
    reminderEmailSentAt?: string;
    statusEmailSentAt?: string;
    ticketEmailSentAt?: string;
    declarationEmailSentAt?: string;
    lastEmailType?: string;
    lastEmailProvider?: string;
    lastEmailAttemptAt?: string;
    lastEmailError?: string | null;
}

export default function BookingDetailPage() {
    const params = useParams();
    const router = useRouter();
    const [booking, setBooking] = useState<BookingDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [confirming, setConfirming] = useState(false);
    const [editing, setEditing] = useState(false);
    const [seatNumber, setSeatNumber] = useState("");
    const [processing, setProcessing] = useState(false);
    const [newStatus, setNewStatus] = useState<'pending' | 'confirmed' | 'rejected' | 'registrationConfirmed' | 'admin_registered'>('confirmed');
    const [showRecordPayment, setShowRecordPayment] = useState(false);
    const [showUploadAadhaar, setShowUploadAadhaar] = useState(false);
    const [recordPaymentData, setRecordPaymentData] = useState({
        amount: '',
        method: 'cash',
        reference: '',
        note: '',
    });
    const [recordingPayment, setRecordingPayment] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [declarationNote, setDeclarationNote] = useState("");
    const [verifyingDeclaration, setVerifyingDeclaration] = useState(false);

    useEffect(() => {
        fetchBooking();
    }, [params.bookingId]);

    const fetchBooking = async () => {
        try {
            const res = await fetch(`/api/bookings/${params.bookingId}`);
            if (res.ok) {
                const data = await res.json();
                setBooking(data);
                if (data.seatNumber) setSeatNumber(data.seatNumber);
                if (data.status) setNewStatus(data.status);
                setDeclarationNote(data.declarationAdminNote || "");
            } else {
                toast({
                    title: "Error",
                    description: "Failed to fetch booking details",
                    variant: "destructive"
                });
            }
        } catch (error) {
            console.error("Error:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateStatus = async (status: 'confirmed' | 'rejected') => {
        if (status === 'confirmed' && !seatNumber) {
            setConfirming(true);
            return;
        }

        if (status === 'rejected' && !confirm("Are you sure you want to reject this booking?")) return;

        setProcessing(true);
        try {
            const body: any = { status };
            if (status === 'confirmed') body.seatNumber = seatNumber;

            const res = await fetch(`/api/bookings/${params.bookingId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body)
            });

            if (res.ok) {
                const data = await res.json().catch(() => ({}));
                toast({
                    title: data.emailSent === false ? "Updated (Email Failed)" : "Success",
                    description:
                        data.emailSent === false
                            ? `Booking ${status}, but the notification email failed to send.`
                            : `Booking ${status} successfully`,
                    variant: data.emailSent === false ? "destructive" : "default",
                });
                setBooking(prev => prev ? { ...prev, status, seatNumber: status === 'confirmed' ? seatNumber : undefined } : null);
                setConfirming(false);
                fetchBooking();
            } else {
                throw new Error("Failed to update");
            }
        } catch (error) {
            toast({
                title: "Error",
                description: "Failed to update booking status",
                variant: "destructive"
            });
        } finally {
            setProcessing(false);
        }
    };

    const handleEditBooking = async () => {
        setProcessing(true);
        try {
            const body: any = { status: newStatus };
            if (newStatus === 'confirmed') body.seatNumber = seatNumber;

            const res = await fetch(`/api/bookings/${params.bookingId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body)
            });

            if (res.ok) {
                const data = await res.json().catch(() => ({}));
                toast({
                    title: data.emailSent === false ? "Updated (Email Failed)" : "Success",
                    description:
                        data.emailSent === false
                            ? "Booking updated, but the status email failed to send."
                            : "Booking updated successfully",
                    variant: data.emailSent === false ? "destructive" : "default",
                });
                setBooking(prev => prev ? { ...prev, status: newStatus, seatNumber: newStatus === 'confirmed' ? seatNumber : undefined } : null);
                setEditing(false);
                fetchBooking();
            } else {
                throw new Error("Failed to update");
            }
        } catch (error) {
            toast({
                title: "Error",
                description: "Failed to update booking",
                variant: "destructive"
            });
        } finally {
            setProcessing(false);
        }
    };

    const handleRecordPayment = async () => {
        if (!recordPaymentData.amount || Number(recordPaymentData.amount) <= 0) {
            toast({ title: 'Error', description: 'Enter a valid amount', variant: 'destructive' });
            return;
        }
        setRecordingPayment(true);
        try {
            const res = await fetch(`/api/bookings/${params.bookingId}/record-payment`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    amount: Number(recordPaymentData.amount),
                    method: recordPaymentData.method,
                    reference: recordPaymentData.reference || undefined,
                    note: recordPaymentData.note || undefined,
                }),
            });
            const data = await res.json();
            if (res.ok) {
                toast({
                    title: data.emailSent === false ? 'Payment Recorded (Email Failed)' : 'Payment Recorded',
                    description:
                        data.emailSent === false
                            ? `₹${recordPaymentData.amount} recorded (remaining: ₹${data.data.remaining}), but email failed to send.`
                            : `₹${recordPaymentData.amount} recorded. Remaining: ₹${data.data.remaining}`,
                    variant: data.emailSent === false ? 'destructive' : 'default',
                });
                setShowRecordPayment(false);
                setRecordPaymentData({ amount: '', method: 'cash', reference: '', note: '' });
                fetchBooking(); // refresh data
            } else {
                toast({ title: 'Error', description: data.error || 'Failed to record payment', variant: 'destructive' });
            }
        } catch (error) {
            toast({ title: 'Error', description: 'Failed to record payment', variant: 'destructive' });
        } finally {
            setRecordingPayment(false);
        }
    };

    const handleDeleteBooking = async () => {
        setDeleting(true);
        try {
            const res = await fetch(`/api/bookings/${params.bookingId}`, {
                method: "DELETE",
            });
            if (res.ok) {
                toast({
                    title: "Deleted",
                    description: "Booking has been deleted successfully",
                });
                router.back();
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
            setDeleting(false);
        }
    };

    const handleDeclarationReview = async (nextStatus: 'verified' | 'rejected') => {
        if (!booking) return;
        setVerifyingDeclaration(true);
        try {
            const res = await fetch(`/api/bookings/${encodeURIComponent(booking.id)}/declaration`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    declarationStatus: nextStatus,
                    declarationAdminNote: declarationNote.trim(),
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || "Failed to update declaration status");
            }
            setBooking((prev) =>
                prev
                    ? {
                        ...prev,
                        declarationStatus: data.data.declarationStatus,
                        declarationAdminNote: data.data.declarationAdminNote,
                        declarationVerifiedAt: data.data.declarationVerifiedAt,
                    }
                    : null
            );
            toast({
                title:
                    data.emailSent === false
                        ? nextStatus === 'verified'
                            ? "Declaration Verified (Email Failed)"
                            : "Resubmission Requested (Email Failed)"
                        : nextStatus === 'verified'
                            ? "Declaration Verified"
                            : "Resubmission Requested",
                description:
                    data.emailSent === false
                        ? "Status saved, but the email notification failed to send."
                        : nextStatus === 'verified'
                            ? "Traveler's submitted declaration copy is marked as Verified."
                            : "Traveler will be asked to update and resubmit their declaration.",
                variant: data.emailSent === false ? "destructive" : "default",
            });
            fetchBooking();
        } catch (error: unknown) {
            toast({
                title: "Error",
                description: error instanceof Error ? error.message : "Failed to review declaration",
                variant: "destructive",
            });
        } finally {
            setVerifyingDeclaration(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-black text-white">
                <Loader2 className="w-8 h-8 animate-spin text-gold" />
            </div>
        );
    }

    if (!booking) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-black text-white gap-4">
                <p>Booking not found</p>
                <Button onClick={() => router.back()}>Go Back</Button>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-black text-white p-8">
            <div className="max-w-4xl mx-auto space-y-8">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Button
                            variant="ghost"
                            onClick={() => router.back()}
                            className="text-gray-400 hover:text-white"
                        >
                            <ArrowLeft className="w-4 h-4 mr-2" />
                            Back
                        </Button>
                        <h1 className="text-3xl font-bold text-gold">Booking Details</h1>
                    </div>
                    <div className="flex gap-2">
                        {booking.status === 'pending' && (
                            <>
                                <Button
                                    onClick={() => setConfirming(true)}
                                    className="bg-green-600 hover:bg-green-700 text-white"
                                >
                                    <Check className="w-4 h-4 mr-2" />
                                    Confirm
                                </Button>
                                <Button
                                    onClick={() => handleUpdateStatus('rejected')}
                                    variant="destructive"
                                >
                                    <X className="w-4 h-4 mr-2" />
                                    Reject
                                </Button>
                            </>
                        )}
                        {booking.status !== 'pending' && (
                            <div className="flex items-center gap-2">
                                {booking.status === 'confirmed' && (
                                    <div className="px-4 py-2 bg-green-500/20 text-green-400 border border-green-500/30 rounded-md font-medium flex items-center gap-2">
                                        <Check className="w-4 h-4" /> Confirmed (Seat: {booking.seatNumber})
                                    </div>
                                )}
                                {booking.status === 'registrationConfirmed' && (
                                    <div className="px-4 py-2 bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-md font-medium flex items-center gap-2">
                                        <Check className="w-4 h-4" /> Registration Confirmed
                                    </div>
                                )}
                                {booking.status === 'admin_registered' && (
                                    <div className="px-4 py-2 bg-sky-500/20 text-sky-400 border border-sky-500/30 rounded-md font-medium flex items-center gap-2">
                                        <Check className="w-4 h-4" /> Admin Registered
                                    </div>
                                )}
                                {booking.status === 'rejected' && (
                                    <div className="px-4 py-2 bg-red-500/20 text-red-400 border border-red-500/30 rounded-md font-medium flex items-center gap-2">
                                        <X className="w-4 h-4" /> Rejected
                                    </div>
                                )}
                                <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={() => {
                                        setNewStatus(booking.status);
                                        setSeatNumber(booking.seatNumber || "");
                                        setEditing(true);
                                    }}
                                    className="border-white/10 hover:bg-white/10 hover:text-white"
                                >
                                    <Edit className="w-4 h-4" />
                                </Button>
                                <Button
                                    onClick={() => {
                                        const remaining = (booking.amount || 0) - (booking.amountPaid || 0);
                                        setRecordPaymentData(prev => ({ ...prev, amount: String(remaining > 0 ? remaining : '') }));
                                        setShowRecordPayment(true);
                                    }}
                                    className="bg-green-600 hover:bg-green-700 text-white"
                                >
                                    💰 Record Payment
                                </Button>
                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <Button
                                            variant="destructive"
                                            size="sm"
                                            className="bg-red-600 hover:bg-red-700 text-white"
                                            disabled={deleting}
                                        >
                                            {deleting ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Trash2 className="w-4 h-4 mr-1" />}
                                            Delete
                                        </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent className="bg-gray-900 border-white/10 text-white">
                                        <AlertDialogHeader>
                                            <AlertDialogTitle>Delete Booking</AlertDialogTitle>
                                            <AlertDialogDescription className="text-gray-400">
                                                Are you sure you want to permanently delete this booking for <strong className="text-white">{booking.fullName}</strong>? This action cannot be undone.
                                            </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                            <AlertDialogCancel className="bg-white/5 border-white/10 text-gray-400 hover:bg-white/10 hover:text-white">
                                                Cancel
                                            </AlertDialogCancel>
                                            <AlertDialogAction
                                                onClick={handleDeleteBooking}
                                                className="bg-red-600 hover:bg-red-700 text-white"
                                            >
                                                Delete Permanently
                                            </AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                            </div>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Personal Info */}
                    <Card className="bg-white/5 border-white/10">
                        <CardHeader>
                            <CardTitle className="text-white">Personal Information</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <Label className="text-gray-400">Full Name</Label>
                                    <p className="text-white font-medium mt-1">{booking.fullName}</p>
                                </div>
                                <div>
                                    <Label className="text-gray-400">Mobile Number</Label>
                                    <p className="text-white font-medium mt-1">{booking.mobileNo}</p>
                                </div>
                                <div className="col-span-2">
                                    <Label className="text-gray-400">Email Address</Label>
                                    <p className="text-white font-medium mt-1">{booking.email}</p>
                                </div>
                                <div className="col-span-2">
                                    <Label className="text-gray-400">Aadhaar Number</Label>
                                    <p className="text-white font-medium mt-1">{booking.aadhaarNo}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Payment Info */}
                    <Card className="bg-white/5 border-white/10">
                        <CardHeader>
                            <CardTitle className="text-white">Payment Details</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {/* Payment Status Badge */}
                            {booking.paymentStatus === 'paid' ? (
                                <div className="flex items-center gap-2 px-3 py-2 bg-green-500/10 border border-green-500/20 rounded-lg">
                                    <Check className="w-4 h-4 text-green-400" />
                                    <span className="text-green-400 font-medium text-sm">Fully Paid via Razorpay</span>
                                </div>
                            ) : booking.paymentStatus === 'partial' ? (
                                <div className="flex items-center gap-2 px-3 py-2 bg-orange-500/10 border border-orange-500/20 rounded-lg">
                                    <Check className="w-4 h-4 text-orange-400" />
                                    <span className="text-orange-400 font-medium text-sm">
                                        Partial Payment — ₹{booking.amountPaid?.toLocaleString()} of ₹{booking.amount?.toLocaleString()} paid
                                    </span>
                                </div>
                            ) : booking.paymentrefno ? (
                                <div>
                                    <Label className="text-gray-400">Payment Reference Number (Legacy)</Label>
                                    <p className="text-white font-mono mt-1 bg-black/30 p-2 rounded border border-white/5">
                                        {booking.paymentrefno}
                                    </p>
                                </div>
                            ) : null}

                            {/* Razorpay IDs */}
                            {booking.razorpayPaymentId && (
                                <div>
                                    <Label className="text-gray-400">Razorpay Payment ID</Label>
                                    <p className="text-white font-mono mt-1 bg-black/30 p-2 rounded border border-white/5 text-sm break-all">
                                        {booking.razorpayPaymentId}
                                    </p>
                                </div>
                            )}
                            {booking.razorpayOrderId && (
                                <div>
                                    <Label className="text-gray-400">Razorpay Order ID</Label>
                                    <p className="text-white font-mono mt-1 bg-black/30 p-2 rounded border border-white/5 text-sm break-all">
                                        {booking.razorpayOrderId}
                                    </p>
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <Label className="text-gray-400">{booking.paymentStatus === 'partial' ? 'Amount Paid' : 'Total Amount'}</Label>
                                    <p className="text-white font-medium mt-1 text-lg text-gold">
                                        ₹{(booking.amountPaid || booking.amount)?.toLocaleString() || 'N/A'}
                                        {booking.paymentStatus === 'partial' && booking.amount && (
                                            <span className="text-sm text-gray-400 ml-1">/ ₹{booking.amount.toLocaleString()}</span>
                                        )}
                                    </p>
                                </div>
                                <div>
                                    <Label className="text-gray-400">Transportation</Label>
                                    <p className="text-white font-medium mt-1 capitalize">
                                        {booking.transportMode || 'Not specified'}
                                    </p>
                                </div>
                            </div>
                            <div>
                                <Label className="text-gray-400">Booking Date</Label>
                                <p className="text-white font-medium mt-1">
                                    {new Date(booking.createdAt).toLocaleString()}
                                </p>
                            </div>
                            <div className="pt-3 border-t border-white/10 space-y-1.5">
                                <Label className="text-gray-400">Automated Email Status</Label>
                                {booking.lastEmailError ? (
                                    <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded px-2.5 py-1.5 break-words">
                                        Last email failed ({booking.lastEmailType || "email"}): {booking.lastEmailError}
                                    </p>
                                ) : booking.lastEmailAttemptAt ||
                                  booking.confirmationEmailSentAt ||
                                  booking.registrationEmailSentAt ||
                                  booking.reminderEmailSentAt ||
                                  booking.ticketEmailSentAt ||
                                  booking.statusEmailSentAt ||
                                  booking.declarationEmailSentAt ? (
                                    <div className="text-xs text-emerald-400 space-y-0.5">
                                        {booking.confirmationEmailSentAt && (
                                            <p>✓ Confirmation sent {new Date(booking.confirmationEmailSentAt).toLocaleString()}</p>
                                        )}
                                        {booking.registrationEmailSentAt && (
                                            <p>✓ Registration email sent {new Date(booking.registrationEmailSentAt).toLocaleString()}</p>
                                        )}
                                        {booking.reminderEmailSentAt && (
                                            <p>✓ Balance reminder sent {new Date(booking.reminderEmailSentAt).toLocaleString()}</p>
                                        )}
                                        {booking.ticketEmailSentAt && (
                                            <p>✓ Train ticket sent {new Date(booking.ticketEmailSentAt).toLocaleString()}</p>
                                        )}
                                        {booking.declarationEmailSentAt && (
                                            <p>✓ Declaration update sent {new Date(booking.declarationEmailSentAt).toLocaleString()}</p>
                                        )}
                                        {booking.statusEmailSentAt && (
                                            <p>✓ Status update sent {new Date(booking.statusEmailSentAt).toLocaleString()}</p>
                                        )}
                                        {booking.lastEmailProvider && (
                                            <p className="text-gray-500">via {booking.lastEmailProvider}</p>
                                        )}
                                    </div>
                                ) : (
                                    <p className="text-xs text-gray-500">No email delivery log recorded yet.</p>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Aadhaar Images (Both Sides) */}
                    <Card className="bg-white/5 border-white/10">
                        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
                            <CardTitle className="text-white flex items-center gap-2">
                                <Shield className="w-5 h-5 text-gold" />
                                Aadhaar Card (Both Sides)
                            </CardTitle>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setShowUploadAadhaar(true)}
                                className="border-gold/40 bg-gold/10 hover:bg-gold/20 text-gold text-xs"
                            >
                                <Upload className="w-3.5 h-3.5 mr-1.5" />
                                {getAadhaarUploadState(booking) === 'complete'
                                    ? 'Update Both Sides'
                                    : 'Upload Both Sides'}
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {(() => {
                                const { frontUrl, backUrl } = getAadhaarSides(booking);
                                return (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {[
                                            { label: 'Front Side', url: frontUrl },
                                            { label: 'Back Side', url: backUrl },
                                        ].map((item) => (
                                            <div key={item.label} className="space-y-2">
                                                <Label className="text-gray-400 text-xs uppercase tracking-wider">
                                                    {item.label}
                                                </Label>
                                                {item.url ? (
                                                    <div className="relative aspect-video w-full bg-black/50 rounded-lg overflow-hidden border border-white/10 group">
                                                        <img
                                                            src={item.url}
                                                            alt={`Aadhaar ${item.label}`}
                                                            className="w-full h-full object-contain"
                                                        />
                                                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                            <a
                                                                href={item.url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="flex items-center gap-2 text-white hover:text-gold text-sm"
                                                            >
                                                                <ExternalLink className="w-4 h-4" />
                                                                View Full Size
                                                            </a>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="aspect-video w-full rounded-lg border border-dashed border-white/15 bg-black/30 flex items-center justify-center text-xs text-gray-500 italic">
                                                        {item.label} not uploaded
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                );
                            })()}
                        </CardContent>
                    </Card>

                    {/* Payment Screenshot (legacy) or Razorpay status */}
                    <Card className="bg-white/5 border-white/10">
                        <CardHeader>
                            <CardTitle className="text-white">{booking.paymentScreenshot ? 'Payment Screenshot (Legacy)' : 'Payment Method'}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {booking.paymentScreenshot ? (
                                <div className="relative aspect-video w-full bg-black/50 rounded-lg overflow-hidden border border-white/10 group">
                                    <Image
                                        src={booking.paymentScreenshot}
                                        alt="Payment Screenshot"
                                        fill
                                        className="object-contain"
                                    />
                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                        <a
                                            href={booking.paymentScreenshot}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-2 text-white hover:text-gold"
                                        >
                                            <ExternalLink className="w-5 h-5" />
                                            View Full Size
                                        </a>
                                    </div>
                                </div>
                            ) : booking.razorpayPaymentId ? (
                                <div className="flex flex-col items-center justify-center py-8 gap-3">
                                    <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center">
                                        <Check className="w-8 h-8 text-green-400" />
                                    </div>
                                    <p className="text-white font-medium">Paid via Razorpay</p>
                                    <p className="text-gray-400 text-sm text-center">Payment was automatically verified.<br />No manual screenshot required.</p>
                                </div>
                            ) : (
                                <p className="text-gray-500 italic">No payment information available</p>
                            )}
                        </CardContent>
                    </Card>

                    {/* Traveler Declaration — Auto-Saved PDF Copy & Admin Verification */}
                    <Card className="bg-white/5 border-white/10 md:col-span-2">
                        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
                            <CardTitle className="text-white flex items-center gap-2">
                                <FileText className="w-5 h-5 text-gold" />
                                Traveler Self-Declaration &amp; Saved PDF Copy
                            </CardTitle>
                            {(() => {
                                const state = getDeclarationState(booking);
                                const badgeClass =
                                    state === 'verified'
                                        ? 'bg-green-500/20 text-green-400 border-green-500/30'
                                        : state === 'submitted'
                                            ? 'bg-sky-500/20 text-sky-400 border-sky-500/30'
                                            : state === 'rejected'
                                                ? 'bg-red-500/20 text-red-400 border-red-500/30'
                                                : 'bg-white/10 text-gray-300 border-white/15';
                                const label =
                                    state === 'verified'
                                        ? 'Verified ✓'
                                        : state === 'submitted'
                                            ? 'Submitted — Saved PDF Ready'
                                            : state === 'rejected'
                                                ? 'Resubmission Requested'
                                                : state === 'photo_added'
                                                    ? 'Draft In Progress — Photo Added'
                                                    : state === 'ready'
                                                        ? 'Aadhaar Uploaded — Declaration Pending (Mandatory)'
                                                        : 'Not Submitted Yet';
                                return (
                                    <span className={`text-xs font-semibold px-3 py-1 rounded-full border ${badgeClass}`}>
                                        {label}
                                    </span>
                                );
                            })()}
                        </CardHeader>
                        <CardContent className="space-y-5">
                            <div className="grid grid-cols-1 md:grid-cols-[200px_1fr_1fr] gap-5">
                                {/* Passport Photo Preview */}
                                <div className="space-y-2">
                                    <Label className="text-gray-400 text-xs uppercase tracking-wider">
                                        Pasted Passport Photo
                                    </Label>
                                    {booking.passportPhotoUrl ? (
                                        <div className="relative h-48 rounded-lg border border-white/10 bg-black/50 overflow-hidden group">
                                            <img
                                                src={booking.passportPhotoUrl}
                                                alt="Traveler Passport Photo"
                                                className="w-full h-full object-contain"
                                            />
                                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                <a
                                                    href={booking.passportPhotoUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="flex items-center gap-1.5 text-white hover:text-gold text-xs font-medium"
                                                >
                                                    <ExternalLink className="w-4 h-4" /> View Full Size
                                                </a>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="h-48 rounded-lg border border-dashed border-white/15 bg-black/30 flex items-center justify-center text-xs text-gray-500 italic px-3 text-center">
                                            No passport photo pasted yet
                                        </div>
                                    )}
                                </div>

                                {/* Extra Details on Declaration */}
                                <div className="space-y-3 text-sm">
                                    <Label className="text-gray-400 text-xs uppercase tracking-wider">
                                        Emergency & Guardian Details
                                    </Label>
                                    <div className="rounded-lg border border-white/10 bg-black/30 p-3.5 space-y-2 text-xs">
                                        <p className="text-gray-400">
                                            Parent / Guardian:{' '}
                                            <span className="text-white font-medium">
                                                {booking.declarationDetails?.parentGuardianName || 'Not provided'}
                                            </span>
                                        </p>
                                        <p className="text-gray-400">
                                            Emergency Contact:{' '}
                                            <span className="text-white font-medium">
                                                {[
                                                    booking.declarationDetails?.emergencyContactName,
                                                    booking.declarationDetails?.emergencyContactPhone,
                                                ].filter(Boolean).join(' — ') || 'Not provided'}
                                            </span>
                                        </p>
                                        <p className="text-gray-400">
                                            Address / Place:{' '}
                                            <span className="text-white font-medium">
                                                {[
                                                    booking.declarationDetails?.address,
                                                    booking.declarationDetails?.place,
                                                ].filter(Boolean).join(', ') || 'Not provided'}
                                            </span>
                                        </p>
                                        {(booking.declarationSubmittedAt || booking.declarationPdfSavedAt) && (
                                            <p className="text-gray-400 pt-1 border-t border-white/10">
                                                Submitted:{' '}
                                                <span className="text-white">
                                                    {new Date(booking.declarationSubmittedAt || booking.declarationPdfSavedAt!).toLocaleString()}
                                                </span>
                                            </p>
                                        )}
                                        {booking.declarationPdfSize ? (
                                            <p className="text-gray-400">
                                                Saved PDF Size:{' '}
                                                <span className="text-white font-mono">
                                                    {(booking.declarationPdfSize / 1024).toFixed(1)} KB
                                                </span>
                                            </p>
                                        ) : null}
                                        {booking.signedDeclarationUploadedAt && (
                                            <p className="text-gray-400 pt-1 border-t border-white/10">
                                                Legacy Copy Uploaded:{' '}
                                                <span className="text-white">
                                                    {new Date(booking.signedDeclarationUploadedAt).toLocaleString()}
                                                </span>
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Saved Declaration PDF Copy (Auto-Archived on Submission) */}
                                <div className="space-y-3">
                                    <div className="space-y-2">
                                        <Label className="text-gray-400 text-xs uppercase tracking-wider">
                                            Saved Declaration Copy (PDF)
                                        </Label>
                                        {booking.declarationPdfCopyId ? (
                                            <div className="rounded-lg border border-gold/30 bg-gold/5 p-4 space-y-3">
                                                <div className="flex items-start gap-3">
                                                    <div className="w-10 h-10 rounded-lg bg-gold/15 border border-gold/30 flex items-center justify-center shrink-0">
                                                        <FileText className="w-5 h-5 text-gold" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-semibold text-white truncate">
                                                            {booking.declarationPdfFilename || `CONSOUL-Declaration-${booking.fullName}.pdf`}
                                                        </p>
                                                        <p className="text-xs text-gray-400 mt-0.5">
                                                            Immutable copy archived on traveler submission
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex flex-wrap gap-2">
                                                    <a
                                                        href={`/api/bookings/${encodeURIComponent(booking.id)}/declaration-pdf`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-gold hover:bg-yellow-600 text-black text-xs font-bold transition-colors"
                                                    >
                                                        <ExternalLink className="w-3.5 h-3.5" />
                                                        View Saved PDF
                                                    </a>
                                                    <a
                                                        href={`/api/bookings/${encodeURIComponent(booking.id)}/declaration-pdf?download=1`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-white/20 hover:bg-white/10 text-white text-xs font-semibold transition-colors"
                                                    >
                                                        <Download className="w-3.5 h-3.5" />
                                                        Download PDF
                                                    </a>
                                                </div>
                                            </div>
                                        ) : booking.signedDeclarationUrl ? (
                                            <div className="relative h-48 rounded-lg border border-white/10 bg-black/50 overflow-hidden group">
                                                <img
                                                    src={booking.signedDeclarationUrl}
                                                    alt="Legacy Signed Traveler Declaration"
                                                    className="w-full h-full object-contain"
                                                />
                                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                    <a
                                                        href={booking.signedDeclarationUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="flex items-center gap-1.5 text-white hover:text-gold text-xs font-medium"
                                                    >
                                                        <ExternalLink className="w-4 h-4" /> View Legacy Signed Photo
                                                    </a>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="h-36 rounded-lg border border-dashed border-white/15 bg-black/30 flex items-center justify-center text-xs text-gray-500 italic px-4 text-center">
                                                Traveler has not submitted the declaration yet
                                            </div>
                                        )}
                                    </div>
                                    {booking.travelerSignatureUrl && (
                                        <div className="space-y-1.5">
                                            <Label className="text-gray-400 text-xs uppercase tracking-wider">
                                                Uploaded Traveler Signature (High Quality)
                                            </Label>
                                            <a
                                                href={booking.travelerSignatureUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="block h-20 rounded-lg border border-white/10 bg-white overflow-hidden p-1.5"
                                            >
                                                <img
                                                    src={booking.travelerSignatureUrl}
                                                    alt="Traveler Signature"
                                                    className="w-full h-full object-contain"
                                                />
                                            </a>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {booking.declarationPdfCopyId && (
                                <div className="rounded-lg overflow-hidden border border-white/10 bg-zinc-950 hidden sm:block">
                                    <iframe
                                        src={`/api/bookings/${encodeURIComponent(booking.id)}/declaration-pdf`}
                                        title={`Saved Declaration PDF for ${booking.fullName}`}
                                        className="w-full h-[540px]"
                                    />
                                </div>
                            )}

                            {(booking.declarationPdfCopyId || booking.declarationPdfSavedAt || booking.signedDeclarationUrl) && (
                                <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                                    <div className="flex-1 space-y-1.5">
                                        <Label className="text-gray-400 text-xs">
                                            Verification Note (Visible to traveler if resubmission requested)
                                        </Label>
                                        <Input
                                            value={declarationNote}
                                            onChange={(e) => setDeclarationNote(e.target.value)}
                                            placeholder="e.g. Verified clearly, or Address/signature unclear"
                                            className="bg-black/50 border-white/10 text-white text-sm"
                                        />
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            type="button"
                                            disabled={verifyingDeclaration}
                                            onClick={() => handleDeclarationReview('verified')}
                                            className="bg-green-600 hover:bg-green-700 text-white font-semibold"
                                        >
                                            <FileCheck2 className="w-4 h-4 mr-1.5" />
                                            {verifyingDeclaration ? 'Saving...' : 'Mark Declaration Verified'}
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="destructive"
                                            disabled={verifyingDeclaration}
                                            onClick={() => handleDeclarationReview('rejected')}
                                        >
                                            <X className="w-4 h-4 mr-1.5" />
                                            Request Resubmission
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* Confirm Dialog */}
            <Dialog open={confirming} onOpenChange={setConfirming}>
                <DialogContent className="bg-gray-900 border-white/10 text-white">
                    <DialogHeader>
                        <DialogTitle>Confirm Booking</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <p className="text-gray-300">Assign a seat number to confirm this booking.</p>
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
                        <Button variant="ghost" onClick={() => setConfirming(false)} className="text-gray-400">
                            Cancel
                        </Button>
                        <Button
                            onClick={() => handleUpdateStatus('confirmed')}
                            disabled={!seatNumber || processing}
                            className="bg-gold text-black hover:bg-yellow-600"
                        >
                            {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Confirm Booking"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Edit Dialog */}
            <Dialog open={editing} onOpenChange={setEditing}>
                <DialogContent className="bg-gray-900 border-white/10 text-white">
                    <DialogHeader>
                        <DialogTitle>Edit Booking</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label>Status</Label>
                            <Select
                                value={newStatus}
                                onValueChange={(val: 'pending' | 'confirmed' | 'rejected' | 'registrationConfirmed' | 'admin_registered') => setNewStatus(val)}
                            >
                                <SelectTrigger className="bg-black/50 border-white/10 text-white">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-gray-800 border-white/10 text-white">
                                    <SelectItem value="pending">Pending</SelectItem>
                                    <SelectItem value="confirmed">Confirmed</SelectItem>
                                    <SelectItem value="registrationConfirmed">Registration Confirmed</SelectItem>
                                    <SelectItem value="admin_registered">Admin Registered</SelectItem>
                                    <SelectItem value="rejected">Rejected</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {newStatus === 'confirmed' && (
                            <div className="space-y-2">
                                <Label htmlFor="edit-seat">Seat Number</Label>
                                <Input
                                    id="edit-seat"
                                    value={seatNumber}
                                    onChange={(e) => setSeatNumber(e.target.value)}
                                    placeholder="e.g. A1, 12, etc."
                                    className="bg-black/50 border-white/10 text-white"
                                />
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setEditing(false)} className="text-gray-400">
                            Cancel
                        </Button>
                        <Button
                            onClick={handleEditBooking}
                            disabled={(newStatus === 'confirmed' && !seatNumber) || processing}
                            className="bg-gold text-black hover:bg-yellow-600"
                        >
                            {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Changes"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Record Payment Dialog */}
            <Dialog open={showRecordPayment} onOpenChange={setShowRecordPayment}>
                <DialogContent className="bg-black border-white/10 text-white max-w-md">
                    <DialogHeader>
                        <DialogTitle>Record Offline Payment</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div>
                            <Label className="text-gray-400">Amount (₹)</Label>
                            <Input
                                type="number"
                                value={recordPaymentData.amount}
                                onChange={(e) => setRecordPaymentData(prev => ({ ...prev, amount: e.target.value }))}
                                className="bg-white/5 border-white/10 text-white mt-1"
                                placeholder="Enter amount received"
                            />
                        </div>
                        <div>
                            <Label className="text-gray-400">Payment Method</Label>
                            <select
                                value={recordPaymentData.method}
                                onChange={(e) => setRecordPaymentData(prev => ({ ...prev, method: e.target.value }))}
                                className="w-full mt-1 px-3 py-2 rounded-md bg-white/5 border border-white/10 text-white"
                            >
                                <option value="cash">Cash</option>
                                <option value="bank_transfer">Bank Transfer</option>
                                <option value="upi_direct">UPI Direct</option>
                            </select>
                        </div>
                        <div>
                            <Label className="text-gray-400">Reference / UTR (optional)</Label>
                            <Input
                                value={recordPaymentData.reference}
                                onChange={(e) => setRecordPaymentData(prev => ({ ...prev, reference: e.target.value }))}
                                className="bg-white/5 border-white/10 text-white mt-1"
                                placeholder="UTR or transaction reference"
                            />
                        </div>
                        <div>
                            <Label className="text-gray-400">Note (optional)</Label>
                            <Input
                                value={recordPaymentData.note}
                                onChange={(e) => setRecordPaymentData(prev => ({ ...prev, note: e.target.value }))}
                                className="bg-white/5 border-white/10 text-white mt-1"
                                placeholder="e.g., Cash received at office"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setShowRecordPayment(false)} className="text-gray-400">
                            Cancel
                        </Button>
                        <Button
                            onClick={handleRecordPayment}
                            disabled={recordingPayment}
                            className="bg-green-600 hover:bg-green-700 text-white"
                        >
                            {recordingPayment ? 'Recording...' : 'Record Payment'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {(() => {
                const { frontUrl, backUrl } = getAadhaarSides(booking);
                return (
                    <UploadAadhaarDialog
                        open={showUploadAadhaar}
                        onOpenChange={setShowUploadAadhaar}
                        bookingId={booking.id}
                        travelerName={booking.fullName}
                        initialAadhaarNo={booking.aadhaarNo || ""}
                        initialFrontUrl={frontUrl}
                        initialBackUrl={backUrl}
                        darkSurface
                        onSuccess={(updated) => {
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
                        }}
                    />
                );
            })()}
        </div>
    );
}
