"use client";

import { useEffect, useState } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { uploadImageToImgBB } from "@/lib/imgbb";
import { getAadhaarSides, getAadhaarUploadState } from "@/lib/aadhaar";
import {
    DECLARATION_CLAUSES,
    getDeclarationState,
    type DeclarationDetails,
} from "@/lib/declaration";
import { downloadDeclarationPdf } from "@/lib/declaration-pdf";
import {
    Camera,
    CheckCircle2,
    Download,
    ExternalLink,
    FileCheck2,
    FileText,
    Loader2,
    Printer,
    Shield,
    ShieldAlert,
    Sparkles,
    Upload,
} from "lucide-react";

export interface DeclarationResult {
    id: string;
    passportPhotoUrl: string;
    declarationDetails: DeclarationDetails;
    signedDeclarationUrl: string;
    signedDeclarationUploadedAt: string;
    declarationStatus: string;
    declarationAdminNote: string;
    declarationVerifiedAt: string;
}

interface TravelerDeclarationDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    booking: {
        id: string;
        fullName: string;
        email: string;
        mobileNo: string;
        aadhaarNo?: string;
        aadhaarImage?: string;
        aadhaarFrontImage?: string;
        aadhaarBackImage?: string;
        aadhaarUploadedAt?: string;
        seatNumber?: string;
        transportMode?: string;
        passportPhotoUrl?: string;
        declarationDetails?: DeclarationDetails;
        signedDeclarationUrl?: string;
        signedDeclarationUploadedAt?: string;
        declarationStatus?: string;
        declarationAdminNote?: string;
        declarationVerifiedAt?: string;
    };
    trip?: {
        title?: string;
        destination?: string;
        startDate?: string;
        endDate?: string;
    } | null;
    onRequestAadhaarUpload?: () => void;
    onSuccess?: (updated: DeclarationResult) => void;
}

const MAX_IMAGE_SIZE_BYTES = 15 * 1024 * 1024;

function formatTripDates(startDate?: string, endDate?: string): string {
    if (!startDate) return "";
    const fmt = (val: string) =>
        new Date(val).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    return endDate ? `${fmt(startDate)} – ${fmt(endDate)}` : fmt(startDate);
}

/**
 * Interactive A4 Traveler Self-Declaration modal:
 * 1) Aadhaar Front & Back appear on top,
 * 2) Traveler details + Passport Photo paste frame right below,
 * 3) Downloadable A4 PDF unlocks once photo is pasted,
 * 4) Upload signed printout photo for admin verification.
 */
export function TravelerDeclarationDialog({
    open,
    onOpenChange,
    booking,
    trip,
    onRequestAadhaarUpload,
    onSuccess,
}: TravelerDeclarationDialogProps) {
    const [passportPhotoUrl, setPassportPhotoUrl] = useState(
        booking.passportPhotoUrl || ""
    );
    const [signedUrl, setSignedUrl] = useState(
        booking.signedDeclarationUrl || ""
    );
    const [declarationStatus, setDeclarationStatus] = useState(
        booking.declarationStatus || "pending"
    );
    const [adminNote, setAdminNote] = useState(booking.declarationAdminNote || "");
    const [details, setDetails] = useState<DeclarationDetails>({
        parentGuardianName: booking.declarationDetails?.parentGuardianName || "",
        emergencyContactName: booking.declarationDetails?.emergencyContactName || "",
        emergencyContactPhone: booking.declarationDetails?.emergencyContactPhone || "",
        address: booking.declarationDetails?.address || "",
        place: booking.declarationDetails?.place || "",
    });

    const [uploadingPhoto, setUploadingPhoto] = useState(false);
    const [uploadingSigned, setUploadingSigned] = useState(false);
    const [downloadingPdf, setDownloadingPdf] = useState(false);
    const [savingDetails, setSavingDetails] = useState(false);

    useEffect(() => {
        if (!open) return;
        setPassportPhotoUrl(booking.passportPhotoUrl || "");
        setSignedUrl(booking.signedDeclarationUrl || "");
        setDeclarationStatus(booking.declarationStatus || "pending");
        setAdminNote(booking.declarationAdminNote || "");
        setDetails({
            parentGuardianName: booking.declarationDetails?.parentGuardianName || "",
            emergencyContactName: booking.declarationDetails?.emergencyContactName || "",
            emergencyContactPhone: booking.declarationDetails?.emergencyContactPhone || "",
            address: booking.declarationDetails?.address || "",
            place: booking.declarationDetails?.place || "",
        });
    }, [open, booking]);

    const { frontUrl, backUrl } = getAadhaarSides(booking);
    const aadhaarState = getAadhaarUploadState(booking);
    const hasUploadedAadhaar = aadhaarState !== "missing";
    const hasPassportPhoto = Boolean(passportPhotoUrl.trim());
    const canDownload = hasUploadedAadhaar && hasPassportPhoto && !uploadingPhoto && !downloadingPdf;
    const progressState = getDeclarationState({
        ...booking,
        passportPhotoUrl,
        signedDeclarationUrl: signedUrl,
        declarationStatus,
        declarationAdminNote: adminNote,
    });

    const persistDeclaration = async (payload: Record<string, unknown>) => {
        const res = await fetch(
            `/api/bookings/${encodeURIComponent(booking.id)}/declaration`,
            {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            }
        );
        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.error || "Failed to save declaration");
        }
        onSuccess?.(data.data);
        return data.data as DeclarationResult;
    };

    const handlePassportFile = async (file: File) => {
        if (!hasUploadedAadhaar) {
            toast({
                title: "Upload Aadhaar First",
                description: "Please upload your Aadhaar card first before pasting your passport photo.",
                variant: "destructive",
            });
            return;
        }
        if (!file.type.startsWith("image/")) {
            toast({
                title: "Invalid Image",
                description: "Please select an image file (JPG, PNG, or WebP).",
                variant: "destructive",
            });
            return;
        }
        if (file.size > MAX_IMAGE_SIZE_BYTES) {
            toast({
                title: "File Too Large",
                description: "Please use an image smaller than 15 MB.",
                variant: "destructive",
            });
            return;
        }

        setUploadingPhoto(true);
        try {
            const uploaded = await uploadImageToImgBB(file);
            const updated = await persistDeclaration({
                passportPhotoUrl: uploaded.url,
                declarationDetails: details,
            });
            setPassportPhotoUrl(updated.passportPhotoUrl);
            toast({
                title: "Passport Photo Pasted",
                description: "Your declaration PDF is now unlocked and ready to download.",
            });
        } catch (err: unknown) {
            toast({
                title: "Upload Failed",
                description:
                    err instanceof Error ? err.message : "Could not paste passport photo.",
                variant: "destructive",
            });
        } finally {
            setUploadingPhoto(false);
        }
    };

    const handleClipboardPaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
        const items = e.clipboardData?.items;
        if (!items) return;
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.startsWith("image/")) {
                const pasted = items[i].getAsFile();
                if (pasted) {
                    e.preventDefault();
                    await handlePassportFile(pasted);
                    return;
                }
            }
        }
    };

    const handleSaveDetails = async () => {
        setSavingDetails(true);
        try {
            await persistDeclaration({ declarationDetails: details });
            toast({
                title: "Details Saved",
                description: "Declaration traveler details updated cleanly.",
            });
        } catch (err: unknown) {
            toast({
                title: "Save Failed",
                description: err instanceof Error ? err.message : "Could not save details.",
                variant: "destructive",
            });
        } finally {
            setSavingDetails(false);
        }
    };

    const handleDownloadPdf = async () => {
        if (!canDownload) return;
        setDownloadingPdf(true);
        try {
            await persistDeclaration({ declarationDetails: details }).catch(() => {});
            await downloadDeclarationPdf({
                bookingId: booking.id,
                fullName: booking.fullName,
                email: booking.email,
                mobileNo: booking.mobileNo,
                aadhaarNo: booking.aadhaarNo,
                seatNumber: booking.seatNumber,
                transportMode: booking.transportMode,
                tripTitle: trip?.title || "CONSOUL Expedition",
                tripDestination: trip?.destination,
                tripDates: formatTripDates(trip?.startDate, trip?.endDate),
                hasAadhaarFront: Boolean(frontUrl),
                hasAadhaarBack: Boolean(backUrl),
                hasPassportPhoto: Boolean(passportPhotoUrl),
                details,
            });
            toast({
                title: "Declaration Downloaded",
                description: "Print the PDF, sign manually with a pen, and upload a photo back below.",
            });
        } catch (err: unknown) {
            toast({
                title: "PDF Generation Error",
                description:
                    err instanceof Error ? err.message : "Unable to generate declaration PDF.",
                variant: "destructive",
            });
        } finally {
            setDownloadingPdf(false);
        }
    };

    const handleSignedUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            toast({
                title: "Invalid File",
                description: "Please upload a clear photo/scan (JPG, PNG, or WebP) of the signed printout.",
                variant: "destructive",
            });
            return;
        }
        if (file.size > MAX_IMAGE_SIZE_BYTES) {
            toast({
                title: "File Too Large",
                description: "Please choose a photo smaller than 15 MB.",
                variant: "destructive",
            });
            return;
        }

        setUploadingSigned(true);
        try {
            const uploaded = await uploadImageToImgBB(file);
            const updated = await persistDeclaration({
                signedDeclarationUrl: uploaded.url,
                declarationDetails: details,
            });
            setSignedUrl(updated.signedDeclarationUrl);
            setDeclarationStatus(updated.declarationStatus);
            setAdminNote(updated.declarationAdminNote || "");
            toast({
                title: "Signed Declaration Uploaded",
                description: "Submitted to CONSOUL INDIA admin portal for verification check.",
            });
        } catch (err: unknown) {
            toast({
                title: "Upload Failed",
                description:
                    err instanceof Error ? err.message : "Could not upload signed declaration.",
                variant: "destructive",
            });
        } finally {
            setUploadingSigned(false);
        }
    };

    const photoInputId = `declaration-photo-${booking.id}`;
    const signedInputId = `declaration-signed-${booking.id}`;
    const tripDatesText = formatTripDates(trip?.startDate, trip?.endDate);

    return (
        <Dialog
            open={open}
            onOpenChange={(next) =>
                !uploadingPhoto && !uploadingSigned && !downloadingPdf && onOpenChange(next)
            }
        >
            <DialogContent className="bg-background border-border text-foreground max-w-4xl max-h-[94vh] overflow-y-auto p-4 sm:p-6">
                <DialogHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
                        <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl">
                            <FileText className="w-5 h-5 text-amber-500" />
                            Traveler Self-Declaration & Indemnity
                        </DialogTitle>
                        <span
                            className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                                progressState === "verified"
                                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                    : progressState === "submitted"
                                        ? "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30"
                                        : progressState === "rejected"
                                            ? "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30"
                                            : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                            }`}
                        >
                            {progressState === "verified"
                                ? "Verified by CONSOUL ✓"
                                : progressState === "submitted"
                                    ? "Submitted — Awaiting Admin Check"
                                    : progressState === "rejected"
                                        ? "Re-upload Requested"
                                        : "Optional / Recommended"}
                        </span>
                    </div>
                    <DialogDescription className="text-xs sm:text-sm text-muted-foreground">
                        Authentic trip declaration: your Aadhaar appears on top, details & passport photo right below, followed by safety/calamity indemnity clauses. Paste your photo to download, print & sign manually, then upload for admin verification.
                    </DialogDescription>
                </DialogHeader>

                {!hasUploadedAadhaar ? (
                    <div className="my-4 p-6 rounded-2xl border border-amber-500/30 bg-amber-500/5 text-center space-y-4">
                        <div className="w-12 h-12 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto">
                            <Shield className="w-6 h-6 text-amber-500" />
                        </div>
                        <div className="space-y-1">
                            <h3 className="font-bold text-base">Upload Your Aadhaar Card First</h3>
                            <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
                                To make the declaration authentic, your uploaded Aadhaar card appears automatically at the top of the generated form. Uploading it takes less than a minute.
                            </p>
                        </div>
                        {onRequestAadhaarUpload && (
                            <Button
                                type="button"
                                onClick={() => {
                                    onOpenChange(false);
                                    onRequestAadhaarUpload();
                                }}
                                className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:brightness-110 text-white font-semibold shadow-md"
                            >
                                <Sparkles className="w-4 h-4 mr-2" />
                                Upload Aadhaar Card Now
                            </Button>
                        )}
                    </div>
                ) : (
                    <div className="space-y-5 mt-1">
                        {progressState === "rejected" && adminNote && (
                            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-sm text-red-600 dark:text-red-400">
                                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                                <div>
                                    <p className="font-semibold">Admin Review Note</p>
                                    <p className="text-xs opacity-90 mt-0.5">{adminNote}</p>
                                </div>
                            </div>
                        )}

                        {/* Quick Additional Details Form (Populates Printed Declaration) */}
                        <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                    Optional Emergency & Guardian Fields (Auto-Filled on PDF)
                                </p>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={handleSaveDetails}
                                    disabled={savingDetails}
                                    className="h-7 text-xs"
                                >
                                    {savingDetails ? "Saving..." : "Save Fields"}
                                </Button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                <div>
                                    <Label className="text-[11px] text-muted-foreground">Parent / Guardian Name</Label>
                                    <Input
                                        value={details.parentGuardianName || ""}
                                        onChange={(e) =>
                                            setDetails((prev) => ({
                                                ...prev,
                                                parentGuardianName: e.target.value,
                                            }))
                                        }
                                        placeholder="Optional"
                                        className="h-8 text-xs mt-1 bg-background"
                                    />
                                </div>
                                <div>
                                    <Label className="text-[11px] text-muted-foreground">Emergency Contact Name</Label>
                                    <Input
                                        value={details.emergencyContactName || ""}
                                        onChange={(e) =>
                                            setDetails((prev) => ({
                                                ...prev,
                                                emergencyContactName: e.target.value,
                                            }))
                                        }
                                        placeholder="Optional"
                                        className="h-8 text-xs mt-1 bg-background"
                                    />
                                </div>
                                <div>
                                    <Label className="text-[11px] text-muted-foreground">Emergency Contact Phone</Label>
                                    <Input
                                        value={details.emergencyContactPhone || ""}
                                        onChange={(e) =>
                                            setDetails((prev) => ({
                                                ...prev,
                                                emergencyContactPhone: e.target.value,
                                            }))
                                        }
                                        placeholder="e.g. 9876543210"
                                        className="h-8 text-xs mt-1 bg-background"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <Label className="text-[11px] text-muted-foreground">Residential / Institute Address</Label>
                                    <Input
                                        value={details.address || ""}
                                        onChange={(e) =>
                                            setDetails((prev) => ({
                                                ...prev,
                                                address: e.target.value,
                                            }))
                                        }
                                        placeholder="Optional (or fill with pen after printout)"
                                        className="h-8 text-xs mt-1 bg-background"
                                    />
                                </div>
                                <div>
                                    <Label className="text-[11px] text-muted-foreground">City / Place</Label>
                                    <Input
                                        value={details.place || ""}
                                        onChange={(e) =>
                                            setDetails((prev) => ({
                                                ...prev,
                                                place: e.target.value,
                                            }))
                                        }
                                        placeholder="e.g. Bilaspur"
                                        className="h-8 text-xs mt-1 bg-background"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Authentic Executive White Paper A4 Declaration Preview */}
                        <div
                            onPaste={handleClipboardPaste}
                            className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-lg overflow-hidden"
                        >
                            {/* Top gold accent bar */}
                            <div className="h-1.5 bg-amber-600 w-full" />

                            {/* Clean Editorial Letterhead */}
                            <div className="px-5 sm:px-7 pt-5 pb-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-3.5">
                                    <div className="w-12 h-12 rounded-full overflow-hidden border border-slate-300 shrink-0 bg-white">
                                        <img
                                            src="/images/logo.png"
                                            alt="CONSOUL INDIA"
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                    <div>
                                        <p className="font-bold tracking-wide text-base sm:text-lg text-slate-900">
                                            CONSOUL INDIA
                                        </p>
                                        <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">
                                            Traveler Self-Declaration & Risk Undertaking
                                        </p>
                                        <p className="text-[10px] text-slate-500">
                                            consoulindia.social  •  Pan-India Youth & Institute Expeditions
                                        </p>
                                    </div>
                                </div>
                                <div className="text-left sm:text-right text-[11px] text-slate-600 space-y-0.5">
                                    <p className="font-semibold text-slate-900">
                                        Booking ID: <span className="font-mono">{booking.id}</span>
                                    </p>
                                    {tripDatesText && <p>Trip Dates: {tripDatesText}</p>}
                                    <p>
                                        Issued:{" "}
                                        {new Date().toLocaleDateString("en-IN", {
                                            day: "2-digit",
                                            month: "short",
                                            year: "numeric",
                                        })}
                                    </p>
                                </div>
                            </div>

                            <div className="p-5 sm:p-7 space-y-6 text-xs sm:text-[13px]">
                                {/* 01. TOP: AADHAAR CARD IMAGES FIRST */}
                                <section className="space-y-3">
                                    <div className="pb-1.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-bold text-[11px] uppercase tracking-wider text-slate-900 flex items-center gap-2">
                                            <span className="w-1 h-3.5 bg-amber-600 inline-block" />
                                            01  Identity Verification — Aadhaar Card
                                        </span>
                                        <span className="text-[11px] font-mono text-slate-600">
                                            {booking.aadhaarNo ? `Aadhaar No: ${booking.aadhaarNo}` : "Aadhaar Uploaded"}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {[
                                            { label: "Front Side", url: frontUrl },
                                            { label: "Back Side", url: backUrl },
                                        ].map((item) => (
                                            <div
                                                key={item.label}
                                                className="border border-slate-200 rounded-lg p-2.5 bg-slate-50/70"
                                            >
                                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                                    {item.label}
                                                </p>
                                                {item.url ? (
                                                    <div className="h-32 sm:h-36 bg-white border border-slate-200/80 rounded flex items-center justify-center overflow-hidden p-1.5">
                                                        <img
                                                            src={item.url}
                                                            alt={`Aadhaar ${item.label}`}
                                                            className="w-full h-full object-contain"
                                                        />
                                                    </div>
                                                ) : (
                                                    <div className="h-32 sm:h-36 border border-dashed border-slate-300 rounded flex items-center justify-center text-[11px] text-slate-400 italic">
                                                        Not Uploaded
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </section>

                                {/* 02. JUST BELOW AADHAAR: DETAILS + PASSPORT PHOTO BOX */}
                                <section className="space-y-3">
                                    <div className="pb-1.5 border-b border-slate-200">
                                        <span className="font-bold text-[11px] uppercase tracking-wider text-slate-900 flex items-center gap-2">
                                            <span className="w-1 h-3.5 bg-amber-600 inline-block" />
                                            02  Traveler Details & Photograph
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-[1fr_165px] gap-6 items-stretch">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 text-xs">
                                            <div className="py-2 border-b border-slate-200">
                                                <p className="text-[10px] font-bold uppercase text-slate-500">Full Name</p>
                                                <p className="font-semibold text-slate-900 mt-0.5">{booking.fullName}</p>
                                            </div>
                                            <div className="py-2 border-b border-slate-200">
                                                <p className="text-[10px] font-bold uppercase text-slate-500">Mobile Number</p>
                                                <p className="font-semibold text-slate-900 mt-0.5">{booking.mobileNo}</p>
                                            </div>
                                            <div className="py-2 border-b border-slate-200">
                                                <p className="text-[10px] font-bold uppercase text-slate-500">Email Address</p>
                                                <p className="font-medium text-slate-900 break-all mt-0.5">{booking.email}</p>
                                            </div>
                                            <div className="py-2 border-b border-slate-200">
                                                <p className="text-[10px] font-bold uppercase text-slate-500">Seat & Transport</p>
                                                <p className="font-medium text-slate-900 mt-0.5">
                                                    {[booking.seatNumber ? `Seat ${booking.seatNumber}` : "", booking.transportMode?.toUpperCase()]
                                                        .filter(Boolean)
                                                        .join(" • ") || "Standard Allocation"}
                                                </p>
                                            </div>
                                            <div className="py-2 border-b border-slate-200 sm:col-span-2">
                                                <p className="text-[10px] font-bold uppercase text-slate-500">Expedition & Destination</p>
                                                <p className="font-semibold text-slate-900 mt-0.5">
                                                    {[trip?.title || "Trip", trip?.destination].filter(Boolean).join(" — ")}
                                                </p>
                                            </div>
                                            <div className="py-2 border-b border-slate-200">
                                                <p className="text-[10px] font-bold uppercase text-slate-500">Guardian / Emergency Contact</p>
                                                <p className="text-slate-800 mt-0.5">
                                                    {[details.parentGuardianName?.trim(), details.emergencyContactName?.trim(), details.emergencyContactPhone?.trim()]
                                                        .filter(Boolean)
                                                        .join(" • ") || "—"}
                                                </p>
                                            </div>
                                            <div className="py-2 border-b border-slate-200">
                                                <p className="text-[10px] font-bold uppercase text-slate-500">City & Address</p>
                                                <p className="text-slate-800 mt-0.5">
                                                    {[details.address?.trim(), details.place?.trim()]
                                                        .filter(Boolean)
                                                        .join(", ") || "—"}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Place to Fit/Paste Passport Photo */}
                                        <div className={`rounded-lg p-2.5 flex flex-col items-center justify-between min-h-[200px] ${
                                            passportPhotoUrl
                                                ? "border border-slate-300 bg-white"
                                                : "border-2 border-dashed border-amber-500 bg-amber-50/40"
                                        }`}>
                                            <input
                                                id={photoInputId}
                                                type="file"
                                                accept="image/*"
                                                disabled={uploadingPhoto}
                                                onChange={(e) => {
                                                    const f = e.target.files?.[0];
                                                    e.target.value = "";
                                                    if (f) void handlePassportFile(f);
                                                }}
                                                className="hidden"
                                            />

                                            {passportPhotoUrl ? (
                                                <>
                                                    <div className="w-full h-36 bg-white rounded overflow-hidden flex items-center justify-center p-1">
                                                        <img
                                                            src={passportPhotoUrl}
                                                            alt="Traveler Passport Photo"
                                                            className="w-full h-full object-contain"
                                                        />
                                                    </div>
                                                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mt-1">
                                                        Passport Photo
                                                    </p>
                                                    <label
                                                        htmlFor={photoInputId}
                                                        className="mt-1.5 w-full text-center text-[11px] font-semibold px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white cursor-pointer transition-colors"
                                                    >
                                                        {uploadingPhoto ? "Uploading..." : "Change Photo"}
                                                    </label>
                                                </>
                                            ) : (
                                                <label
                                                    htmlFor={photoInputId}
                                                    className="w-full h-full flex flex-col items-center justify-center text-center cursor-pointer px-2 py-3"
                                                >
                                                    {uploadingPhoto ? (
                                                        <>
                                                            <Loader2 className="w-7 h-7 text-amber-600 animate-spin mb-2" />
                                                            <span className="text-[11px] font-semibold text-slate-700">
                                                                Uploading Photo...
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center mb-2">
                                                                <Camera className="w-5 h-5 text-amber-700" />
                                                            </div>
                                                            <span className="text-xs font-bold text-slate-900">
                                                                Paste / Upload Photo
                                                            </span>
                                                            <span className="text-[10px] text-slate-600 mt-1">
                                                                Click or press Ctrl+V to fit photo (3.5×4.5 cm)
                                                            </span>
                                                        </>
                                                    )}
                                                </label>
                                            )}
                                        </div>
                                    </div>
                                </section>

                                {/* 03. SELF-DECLARATION LEGAL CLAUSES */}
                                <section className="space-y-3">
                                    <div className="pb-1.5 border-b border-slate-200">
                                        <span className="font-bold text-[11px] uppercase tracking-wider text-slate-900 flex items-center gap-2">
                                            <span className="w-1 h-3.5 bg-amber-600 inline-block" />
                                            03  Self-Declaration, Mishappening & Natural Calamity Undertaking
                                        </span>
                                    </div>
                                    <div className="space-y-2.5 text-[11.5px] leading-relaxed text-slate-700">
                                        {DECLARATION_CLAUSES.map((clause) => (
                                            <div key={clause.title} className="space-y-0.5">
                                                <p className="font-bold text-slate-900">{clause.title}</p>
                                                <p className="pl-2">{clause.text}</p>
                                            </div>
                                        ))}
                                    </div>
                                </section>

                                {/* 04. OPEN MANUAL SIGNATURE BLOCK */}
                                <section className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-6 border-t border-slate-200">
                                    <div className="pt-8 space-y-1">
                                        <div className="border-b border-slate-500" />
                                        <p className="text-[11px] font-bold text-slate-900 pt-1">
                                            Traveler Signature (Sign Manually in Ink)
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                            Name: {booking.fullName} • Date: ___/___/202__
                                        </p>
                                    </div>
                                    <div className="pt-8 space-y-1">
                                        <div className="border-b border-slate-500" />
                                        <p className="text-[11px] font-bold text-slate-900 pt-1">
                                            Parent / Guardian / Emergency Signature
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                            Place: {details.place?.trim() || "__________"} • Contact: {details.emergencyContactPhone?.trim() || "__________"}
                                        </p>
                                    </div>
                                </section>
                            </div>
                        </div>

                        {/* DOWNLOAD STEP (Unlocks Once Passport Photo Is Pasted) */}
                        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                            <div className="space-y-1">
                                <p className="font-bold text-sm flex items-center gap-2">
                                    <Download className="w-4 h-4 text-amber-500" />
                                    Step 1: Download Declaration (After Pasting Photo)
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {hasPassportPhoto
                                        ? "Photo pasted! Download the official PDF, print it out, and sign manually with a pen."
                                        : "Paste or upload your passport-size photo in the photo box above to make the Declaration PDF downloadable."}
                                </p>
                            </div>

                            <div className="flex items-center gap-2 w-full sm:w-auto">
                                <Button
                                    type="button"
                                    onClick={handleDownloadPdf}
                                    disabled={!canDownload}
                                    className="flex-1 sm:flex-initial bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-500 hover:brightness-105 text-black font-bold shadow-md disabled:opacity-50"
                                >
                                    {downloadingPdf ? (
                                        <>
                                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                            Building PDF...
                                        </>
                                    ) : (
                                        <>
                                            <Download className="w-4 h-4 mr-2" />
                                            Download Declaration PDF
                                        </>
                                    )}
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={!canDownload}
                                    onClick={() => window.print()}
                                    title="Print page"
                                    className="shrink-0"
                                >
                                    <Printer className="w-4 h-4" />
                                </Button>
                            </div>
                        </div>

                        {/* UPLOAD SIGNED PRINTOUT STEP */}
                        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <p className="font-bold text-sm flex items-center gap-2">
                                        <FileCheck2 className="w-4 h-4 text-emerald-500" />
                                        Step 2: Upload Manually Signed Declaration for Verification
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        After printing and signing manually with pen, upload a clear photo of the full page here so our team can verify it.
                                    </p>
                                </div>
                                {signedUrl && (
                                    <a
                                        href={signedUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-xs font-semibold text-amber-500 hover:underline inline-flex items-center gap-1"
                                    >
                                        <ExternalLink className="w-3.5 h-3.5" />
                                        View Uploaded Copy
                                    </a>
                                )}
                            </div>

                            <input
                                id={signedInputId}
                                type="file"
                                accept="image/*"
                                capture="environment"
                                disabled={uploadingSigned}
                                onChange={handleSignedUpload}
                                className="hidden"
                            />

                            {signedUrl ? (
                                <div className="flex flex-col sm:flex-row items-center gap-4 p-3 rounded-lg border border-border bg-muted/30">
                                    <img
                                        src={signedUrl}
                                        alt="Uploaded Signed Declaration"
                                        className="w-24 h-28 object-cover rounded border border-border bg-background shrink-0"
                                    />
                                    <div className="flex-1 text-center sm:text-left space-y-1">
                                        <p className="text-sm font-semibold flex items-center justify-center sm:justify-start gap-1.5">
                                            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                            {progressState === "verified"
                                                ? "Signed Declaration Verified by CONSOUL INDIA"
                                                : progressState === "rejected"
                                                    ? "Re-upload Requested — Please Upload a Clear Signed Photo"
                                                    : "Signed Declaration Submitted — Under Admin Check"}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {booking.signedDeclarationUploadedAt
                                                ? `Uploaded on ${new Date(booking.signedDeclarationUploadedAt).toLocaleString("en-IN")}`
                                                : "Uploaded to portal"}
                                        </p>
                                    </div>
                                    <label
                                        htmlFor={signedInputId}
                                        className="px-3.5 py-2 rounded-lg bg-foreground hover:bg-foreground/90 text-background text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                                    >
                                        <Upload className="w-3.5 h-3.5" />
                                        {uploadingSigned ? "Uploading..." : "Replace Signed Copy"}
                                    </label>
                                </div>
                            ) : (
                                <label
                                    htmlFor={signedInputId}
                                    className={`flex flex-col items-center justify-center text-center p-5 rounded-xl border-2 border-dashed border-border hover:border-amber-500/70 bg-muted/20 cursor-pointer transition-colors ${
                                        uploadingSigned ? "opacity-60 pointer-events-none" : ""
                                    }`}
                                >
                                    {uploadingSigned ? (
                                        <>
                                            <Loader2 className="w-7 h-7 text-amber-500 animate-spin mb-2" />
                                            <span className="text-xs font-semibold">
                                                Uploading signed declaration...
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <Upload className="w-6 h-6 text-amber-500 mb-2" />
                                            <span className="text-sm font-semibold">
                                                Click to Upload Signed Printout Photo
                                            </span>
                                            <span className="text-[11px] text-muted-foreground mt-1">
                                                Ensure Aadhaar card, pasted photo, all clauses, and your manual pen signature are clearly visible
                                            </span>
                                        </>
                                    )}
                                </label>
                            )}
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
