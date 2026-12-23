"use client";

import { useEffect, useState } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/frontend/components/ui/dialog";
import { Button } from "@/frontend/components/ui/button";
import { Input } from "@/frontend/components/ui/input";
import { Label } from "@/frontend/components/ui/label";
import { toast } from "@/frontend/hooks/use-toast";
import { uploadImageToImgBB } from "@/frontend/lib/imgbb";
import { getAadhaarSides, getAadhaarUploadState } from "@/frontend/lib/aadhaar";
import {
    DECLARATION_CLAUSES,
    getDeclarationState,
    type DeclarationDetails,
} from "@/frontend/lib/declaration";
import { downloadDeclarationPdf, generateDeclarationPdfBlob } from "@/frontend/lib/declaration-pdf";
import {
    Camera,
    CheckCircle2,
    Download,
    ExternalLink,
    FileCheck2,
    FileText,
    Loader2,
    Printer,
    Send,
    ShieldAlert,
    Upload,
} from "lucide-react";

export interface DeclarationResult {
    id: string;
    passportPhotoUrl: string;
    travelerSignatureUrl: string;
    declarationDetails: DeclarationDetails;
    signedDeclarationUrl: string;
    signedDeclarationUploadedAt: string;
    declarationPdfCopyId?: string;
    declarationPdfSavedAt?: string;
    declarationPdfFilename?: string;
    declarationPdfSize?: number;
    declarationSubmittedAt?: string;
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

function getMissingRequiredDetails(details: DeclarationDetails): string[] {
    const missing: string[] = [];
    if (!details.parentGuardianName?.trim()) missing.push("Parent / Guardian Name");
    if (!details.emergencyContactName?.trim()) missing.push("Emergency Contact Name");
    const phoneDigits = String(details.emergencyContactPhone || "").replace(/\D/g, "");
    if (!phoneDigits) {
        missing.push("Emergency Contact Phone");
    } else if (phoneDigits.length < 10) {
        missing.push("Emergency Contact Phone (min 10 digits)");
    }
    if (!details.address?.trim()) missing.push("Residential / Institute Address");
    if (!details.place?.trim()) missing.push("City / Place");
    return missing;
}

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
 * 1) Aadhaar Front & Back on top,
 * 2) Traveler details + Passport Photo paste frame right below,
 * 3) Risk/Indemnity clauses + high-quality signature upload,
 * 4) Direct Submit saves an immutable official PDF copy straight to the CONSOUL INDIA admin portal.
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
    const [signatureUrl, setSignatureUrl] = useState(
        booking.travelerSignatureUrl || ""
    );
    const [savedPdfCopyId, setSavedPdfCopyId] = useState(
        booking.declarationPdfCopyId || ""
    );
    const [savedPdfAt, setSavedPdfAt] = useState(
        booking.declarationPdfSavedAt || booking.declarationSubmittedAt || ""
    );
    const [declarationStatus, setDeclarationStatus] = useState(
        booking.declarationStatus || "pending"
    );
    const [adminNote, setAdminNote] = useState(booking.declarationAdminNote || "");
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const [details, setDetails] = useState<DeclarationDetails>({
        parentGuardianName: booking.declarationDetails?.parentGuardianName || "",
        emergencyContactName: booking.declarationDetails?.emergencyContactName || "",
        emergencyContactPhone: booking.declarationDetails?.emergencyContactPhone || "",
        address: booking.declarationDetails?.address || "",
        place: booking.declarationDetails?.place || "",
    });

    const [uploadingPhoto, setUploadingPhoto] = useState(false);
    const [uploadingSignature, setUploadingSignature] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [downloadingPdf, setDownloadingPdf] = useState(false);
    const [savingDetails, setSavingDetails] = useState(false);

    useEffect(() => {
        if (!open) return;
        setPassportPhotoUrl(booking.passportPhotoUrl || "");
        setSignatureUrl(booking.travelerSignatureUrl || "");
        setSavedPdfCopyId(booking.declarationPdfCopyId || "");
        setSavedPdfAt(booking.declarationPdfSavedAt || booking.declarationSubmittedAt || "");
        setDeclarationStatus(booking.declarationStatus || "pending");
        setAdminNote(booking.declarationAdminNote || "");
        setAcceptedTerms(
            booking.declarationStatus === "submitted" || booking.declarationStatus === "verified"
        );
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
    const hasUploadedAadhaar = aadhaarState === "complete";
    const hasAnyAadhaar = aadhaarState !== "missing";
    const hasPassportPhoto = Boolean(passportPhotoUrl.trim());
    const hasSignature = Boolean(signatureUrl.trim());
    const missingDetails = getMissingRequiredDetails(details);
    const areDetailsComplete = missingDetails.length === 0;
    const missingDownloadItems: string[] = [];
    if (!hasUploadedAadhaar) {
        missingDownloadItems.push(
            aadhaarState === "partial" ? "Aadhaar Back Side" : "Aadhaar Card (Front & Back)"
        );
    }
    if (!areDetailsComplete) missingDownloadItems.push("Emergency & Guardian Details");
    if (!hasPassportPhoto) missingDownloadItems.push("Passport Photo");
    if (!hasSignature) missingDownloadItems.push("Signature");

    const canDownload =
        missingDownloadItems.length === 0 &&
        !uploadingPhoto &&
        !uploadingSignature &&
        !submitting &&
        !downloadingPdf;
    const isVerified = declarationStatus === "verified";
    const isLocked = isVerified;
    const canSubmit =
        !isLocked &&
        missingDownloadItems.length === 0 &&
        acceptedTerms &&
        !uploadingPhoto &&
        !uploadingSignature &&
        !submitting &&
        !downloadingPdf;
    const progressState = getDeclarationState({
        ...booking,
        passportPhotoUrl,
        declarationPdfCopyId: savedPdfCopyId,
        declarationPdfSavedAt: savedPdfAt,
        declarationStatus,
        declarationAdminNote: adminNote,
    });
    const savedPdfUrl = `/api/bookings/${encodeURIComponent(booking.id)}/declaration-pdf`;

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
        if (!frontUrl) {
            toast({
                title: "Upload Aadhaar First",
                description: "Please upload your Aadhaar card in Section 1 before adding your passport photo.",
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
                title: "Passport Photo Added",
                description: "Complete any remaining items to unlock your Declaration PDF.",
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
        if (!areDetailsComplete) {
            toast({
                title: "Required Fields Missing",
                description: `Please fill: ${missingDetails.join(", ")}.`,
                variant: "destructive",
            });
            return;
        }
        setSavingDetails(true);
        try {
            await persistDeclaration({ declarationDetails: details });
            toast({
                title: "Details Saved",
                description: "All mandatory declaration details saved cleanly.",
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

    const handleSignatureFile = async (file: File) => {
        if (!frontUrl) {
            toast({
                title: "Upload Aadhaar First",
                description: "Please upload your Aadhaar card in Section 1 before uploading your signature.",
                variant: "destructive",
            });
            return;
        }
        if (!file.type.startsWith("image/")) {
            toast({
                title: "Invalid Image",
                description: "Please select a clear image file (PNG, JPG, or WebP) of your signature.",
                variant: "destructive",
            });
            return;
        }
        if (file.size > MAX_IMAGE_SIZE_BYTES) {
            toast({
                title: "File Too Large",
                description: "Please use a signature image smaller than 15 MB.",
                variant: "destructive",
            });
            return;
        }

        setUploadingSignature(true);
        try {
            // Sends original unmodified File bytes to ImgBB so ink strokes stay sharp at high resolution
            const uploaded = await uploadImageToImgBB(file);
            const updated = await persistDeclaration({
                travelerSignatureUrl: uploaded.url,
                declarationDetails: details,
            });
            setSignatureUrl(updated.travelerSignatureUrl);
            toast({
                title: "Signature Uploaded",
                description: "High-quality signature added to your declaration and PDF.",
            });
        } catch (err: unknown) {
            toast({
                title: "Upload Failed",
                description:
                    err instanceof Error ? err.message : "Could not upload signature image.",
                variant: "destructive",
            });
        } finally {
            setUploadingSignature(false);
        }
    };

    const handleDownloadPdf = async () => {
        if (savedPdfCopyId) {
            window.open(`${savedPdfUrl}?download=1`, "_blank", "noopener,noreferrer");
            return;
        }
        if (!areDetailsComplete) {
            toast({
                title: "Complete Required Fields",
                description: `Please fill: ${missingDetails.join(", ")}.`,
                variant: "destructive",
            });
            return;
        }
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
                tripTitle: trip?.title || "CONSOUL Expedition",
                tripDestination: trip?.destination,
                tripDates: formatTripDates(trip?.startDate, trip?.endDate),
                hasAadhaarFront: Boolean(frontUrl),
                hasAadhaarBack: Boolean(backUrl),
                hasPassportPhoto: Boolean(passportPhotoUrl),
                hasSignature: Boolean(signatureUrl),
                details,
            });
            toast({
                title: "Declaration Downloaded",
                description: "Official single-page Declaration PDF downloaded.",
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

    const handleSubmitDeclaration = async () => {
        if (!areDetailsComplete) {
            toast({
                title: "Complete Required Fields",
                description: `Please fill: ${missingDetails.join(", ")}.`,
                variant: "destructive",
            });
            return;
        }
        if (missingDownloadItems.length > 0) {
            toast({
                title: "Declaration Incomplete",
                description: `Still required: ${missingDownloadItems.join(", ")}.`,
                variant: "destructive",
            });
            return;
        }
        if (!acceptedTerms) {
            toast({
                title: "Confirmation Required",
                description: "Please tick the confirmation checkbox before submitting.",
                variant: "destructive",
            });
            return;
        }

        setSubmitting(true);
        try {
            // Generate exact single-page official PDF copy and archive it directly for admin review
            const { blob, filename } = await generateDeclarationPdfBlob({
                bookingId: booking.id,
                fullName: booking.fullName,
                email: booking.email,
                mobileNo: booking.mobileNo,
                aadhaarNo: booking.aadhaarNo,
                tripTitle: trip?.title || "CONSOUL Expedition",
                tripDestination: trip?.destination,
                tripDates: formatTripDates(trip?.startDate, trip?.endDate),
                hasAadhaarFront: Boolean(frontUrl),
                hasAadhaarBack: Boolean(backUrl),
                hasPassportPhoto: Boolean(passportPhotoUrl),
                hasSignature: Boolean(signatureUrl),
                details,
            });

            const formData = new FormData();
            formData.append("file", new File([blob], filename, { type: "application/pdf" }));
            formData.append("acceptedTerms", "true");
            formData.append("declarationDetails", JSON.stringify(details));

            const res = await fetch(
                `/api/bookings/${encodeURIComponent(booking.id)}/declaration-pdf`,
                {
                    method: "POST",
                    body: formData,
                }
            );
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || "Failed to submit declaration");
            }

            const updated = data.data as DeclarationResult;
            setSavedPdfCopyId(updated.declarationPdfCopyId || "");
            setSavedPdfAt(updated.declarationPdfSavedAt || updated.declarationSubmittedAt || "");
            setDeclarationStatus(updated.declarationStatus);
            setAdminNote(updated.declarationAdminNote || "");
            onSuccess?.(updated);

            toast({
                title: "Declaration Submitted ✓",
                description: "A copy of your declaration PDF has been saved for CONSOUL INDIA admin.",
            });
        } catch (err: unknown) {
            toast({
                title: "Submission Failed",
                description:
                    err instanceof Error ? err.message : "Could not submit declaration.",
                variant: "destructive",
            });
        } finally {
            setSubmitting(false);
        }
    };

    const photoInputId = `declaration-photo-${booking.id}`;
    const signatureInputId = `declaration-signature-${booking.id}`;
    const tripDatesText = formatTripDates(trip?.startDate, trip?.endDate);

    return (
        <Dialog
            open={open}
            onOpenChange={(next) =>
                !uploadingPhoto && !uploadingSignature && !submitting && !downloadingPdf && onOpenChange(next)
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
                                    ? "Submitted — Saved to Admin"
                                    : progressState === "rejected"
                                        ? "Resubmission Requested"
                                        : "Mandatory"}
                        </span>
                    </div>
                    <DialogDescription className="text-xs sm:text-sm text-muted-foreground">
                        Fill all mandatory details, upload your Aadhaar, passport photo &amp; signature, and submit directly — a copy of the official single-page PDF is saved automatically for CONSOUL INDIA admin.
                    </DialogDescription>
                </DialogHeader>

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

                        {/* Required Emergency & Guardian Details Form (Populates Printed Declaration) */}
                        <div className="rounded-xl border border-amber-500/35 bg-muted/30 p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-xs font-bold uppercase tracking-wider text-foreground">
                                        Required Emergency &amp; Guardian Fields (Auto-Filled on PDF)
                                    </p>
                                    <span
                                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                                            areDetailsComplete
                                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                                : "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30"
                                        }`}
                                    >
                                        {areDetailsComplete ? "Complete ✓" : "Mandatory"}
                                    </span>
                                </div>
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
                                    <Label className="text-[11px] text-foreground font-medium">
                                        Parent / Guardian Name <span className="text-red-500">*</span>
                                    </Label>
                                    <Input
                                        required
                                        value={details.parentGuardianName || ""}
                                        onChange={(e) =>
                                            setDetails((prev) => ({
                                                ...prev,
                                                parentGuardianName: e.target.value,
                                            }))
                                        }
                                        placeholder="Enter parent / guardian name"
                                        className="h-8 text-xs mt-1 bg-background"
                                    />
                                </div>
                                <div>
                                    <Label className="text-[11px] text-foreground font-medium">
                                        Emergency Contact Name <span className="text-red-500">*</span>
                                    </Label>
                                    <Input
                                        required
                                        value={details.emergencyContactName || ""}
                                        onChange={(e) =>
                                            setDetails((prev) => ({
                                                ...prev,
                                                emergencyContactName: e.target.value,
                                            }))
                                        }
                                        placeholder="Enter emergency contact name"
                                        className="h-8 text-xs mt-1 bg-background"
                                    />
                                </div>
                                <div>
                                    <Label className="text-[11px] text-foreground font-medium">
                                        Emergency Contact Phone <span className="text-red-500">*</span>
                                    </Label>
                                    <Input
                                        required
                                        type="tel"
                                        inputMode="tel"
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
                                    <Label className="text-[11px] text-foreground font-medium">
                                        Residential / Institute Address <span className="text-red-500">*</span>
                                    </Label>
                                    <Input
                                        required
                                        value={details.address || ""}
                                        onChange={(e) =>
                                            setDetails((prev) => ({
                                                ...prev,
                                                address: e.target.value,
                                            }))
                                        }
                                        placeholder="Enter full residential or institute address"
                                        className="h-8 text-xs mt-1 bg-background"
                                    />
                                </div>
                                <div>
                                    <Label className="text-[11px] text-foreground font-medium">
                                        City / Place <span className="text-red-500">*</span>
                                    </Label>
                                    <Input
                                        required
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
                            {!areDetailsComplete && (
                                <p className="text-[11px] text-red-600 dark:text-red-400">
                                    Required before submitting declaration: {missingDetails.join(", ")}.
                                </p>
                            )}
                        </div>

                        {/* Authentic Monochrome White Paper A4 Declaration Preview */}
                        <div
                            onPaste={handleClipboardPaste}
                            className="bg-white text-black rounded-lg border border-neutral-300 shadow-lg overflow-hidden"
                        >
                            {/* Minimal Monochrome Letterhead matching Website Navbar Brand */}
                            <div className="px-5 sm:px-7 pt-5 pb-4 border-b-2 border-black flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <div className="w-11 h-11 rounded-full overflow-hidden shrink-0 bg-black flex items-center justify-center">
                                        <img
                                            src="/images/logo.png"
                                            alt="CONSOUL INDIA"
                                            className="w-full h-full object-cover scale-[1.03]"
                                        />
                                    </div>
                                    <span className="font-black tracking-[0.14em] text-lg text-black uppercase">
                                        CONSOUL INDIA
                                    </span>
                                </div>
                                <div className="text-left sm:text-right text-[11px] text-neutral-700 space-y-0.5">
                                    <p>
                                        Booking ID: <span className="font-mono font-semibold text-black">{booking.id}</span>{" "}
                                        | Date:{" "}
                                        {new Date().toLocaleDateString("en-IN", {
                                            day: "2-digit",
                                            month: "short",
                                            year: "numeric",
                                        })}
                                    </p>
                                    {tripDatesText && <p>Trip Dates: {tripDatesText}</p>}
                                </div>
                            </div>

                            {/* Centered Form Title right below the black border line */}
                            <div className="px-5 sm:px-7 pt-5 pb-1 text-center">
                                <h3 className="font-black uppercase tracking-[0.12em] text-sm sm:text-base text-black">
                                    TRAVELLER SELF-DECLARATION FORM
                                </h3>
                            </div>

                            <div className="p-5 sm:p-7 pt-4 space-y-6 text-xs sm:text-[13px]">
                                {/* 1. TOP: AADHAAR CARD IMAGES FIRST (upload handled inside Fill Declaration) */}
                                <section className="space-y-3">
                                    <div className="pb-1.5 border-b border-black flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-bold text-[11px] uppercase tracking-wider text-black">
                                            1. Identity Verification (Aadhaar Card)
                                        </span>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-[11px] font-mono text-neutral-800">
                                                {booking.aadhaarNo
                                                    ? `Aadhaar No: ${booking.aadhaarNo}`
                                                    : hasUploadedAadhaar
                                                        ? "Aadhaar Uploaded"
                                                        : hasAnyAadhaar
                                                            ? "Back Side Pending"
                                                            : "Not Uploaded"}
                                            </span>
                                            {onRequestAadhaarUpload && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        onOpenChange(false);
                                                        onRequestAadhaarUpload();
                                                    }}
                                                    className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 bg-black hover:bg-neutral-800 text-white transition-colors rounded"
                                                >
                                                    {hasUploadedAadhaar ? "Update Aadhaar" : "Upload Aadhaar"}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {[
                                            { label: "Front Side", url: frontUrl },
                                            { label: "Back Side", url: backUrl },
                                        ].map((item) => (
                                            <div
                                                key={item.label}
                                                className="border border-neutral-800 p-2.5 bg-white"
                                            >
                                                <p className="text-[10px] font-bold uppercase tracking-wider text-black mb-1.5">
                                                    {item.label}
                                                </p>
                                                {item.url ? (
                                                    <div className="h-32 sm:h-36 bg-white flex items-center justify-center overflow-hidden p-1">
                                                        <img
                                                            src={item.url}
                                                            alt={`Aadhaar ${item.label}`}
                                                            className="w-full h-full object-contain"
                                                        />
                                                    </div>
                                                ) : (
                                                    <div className="h-32 sm:h-36 border border-dashed border-neutral-400 flex items-center justify-center text-[11px] text-neutral-500 italic">
                                                        Not Uploaded
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </section>

                                {/* 2. JUST BELOW AADHAAR: DETAILS + PASSPORT PHOTO BOX */}
                                <section className="space-y-3">
                                    <div className="pb-1.5 border-b border-black">
                                        <span className="font-bold text-[11px] uppercase tracking-wider text-black">
                                            2. Traveler Details & Photograph
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-[1fr_165px] gap-6 items-stretch">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 text-xs">
                                            <div className="py-2 border-b border-neutral-300">
                                                <p className="text-[10px] font-bold uppercase text-neutral-600">Full Name</p>
                                                <p className="font-semibold text-black mt-1">{booking.fullName}</p>
                                            </div>
                                            <div className="py-2 border-b border-neutral-300">
                                                <p className="text-[10px] font-bold uppercase text-neutral-600">Mobile Number</p>
                                                <p className="font-semibold text-black mt-1">{booking.mobileNo}</p>
                                            </div>
                                            <div className="py-2 border-b border-neutral-300 sm:col-span-2">
                                                <p className="text-[10px] font-bold uppercase text-neutral-600">Email Address</p>
                                                <p className="font-medium text-black break-all mt-1">{booking.email}</p>
                                            </div>
                                            <div className="py-2 border-b border-neutral-300 sm:col-span-2">
                                                <p className="text-[10px] font-bold uppercase text-neutral-600">Trip & Destination</p>
                                                <p className="font-semibold text-black mt-1">
                                                    {[trip?.title || "Trip", trip?.destination].filter(Boolean).join(" — ")}
                                                </p>
                                            </div>
                                            <div className="py-2 border-b border-neutral-300">
                                                <p className="text-[10px] font-bold uppercase text-neutral-600">Guardian / Emergency Contact</p>
                                                <p className="text-black mt-1">
                                                    {[details.parentGuardianName?.trim(), details.emergencyContactName?.trim(), details.emergencyContactPhone?.trim()]
                                                        .filter(Boolean)
                                                        .join(" • ") || "—"}
                                                </p>
                                            </div>
                                            <div className="py-2 border-b border-neutral-300">
                                                <p className="text-[10px] font-bold uppercase text-neutral-600">Address & City</p>
                                                <p className="text-black mt-1">
                                                    {[details.address?.trim(), details.place?.trim()]
                                                        .filter(Boolean)
                                                        .join(", ") || "—"}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Place to Fit/Paste Passport Photo — Pure Black/White */}
                                        <div className={`p-2.5 flex flex-col items-center justify-between min-h-[200px] ${
                                            passportPhotoUrl
                                                ? "border border-black bg-white"
                                                : "border border-dashed border-black bg-neutral-50"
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
                                                    <div className="w-full h-36 bg-white overflow-hidden flex items-center justify-center p-1">
                                                        <img
                                                            src={passportPhotoUrl}
                                                            alt="Traveler Passport Photo"
                                                            className="w-full h-full object-contain"
                                                        />
                                                    </div>
                                                    <p className="text-[10px] font-bold uppercase tracking-wider text-black mt-1">
                                                        Passport Photo
                                                    </p>
                                                    <label
                                                        htmlFor={photoInputId}
                                                        className="mt-1.5 w-full text-center text-[11px] font-semibold px-2 py-1 bg-black hover:bg-neutral-800 text-white cursor-pointer transition-colors"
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
                                                            <Loader2 className="w-7 h-7 text-black animate-spin mb-2" />
                                                            <span className="text-[11px] font-semibold text-black">
                                                                Uploading Photo...
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <div className="w-10 h-10 rounded-full border border-neutral-400 bg-white flex items-center justify-center mb-2">
                                                                <Camera className="w-5 h-5 text-black" />
                                                            </div>
                                                            <span className="text-xs font-bold text-black">
                                                                Paste / Upload Photo
                                                            </span>
                                                            <span className="text-[10px] text-neutral-600 mt-1">
                                                                Click or press Ctrl+V to fit photo (3.5×4.5 cm)
                                                            </span>
                                                        </>
                                                    )}
                                                </label>
                                            )}
                                        </div>
                                    </div>
                                </section>

                                {/* 3. SELF-DECLARATION LEGAL CLAUSES */}
                                <section className="space-y-3">
                                    <div className="pb-1.5 border-b border-black">
                                        <span className="font-bold text-[11px] uppercase tracking-wider text-black">
                                            3. Self-Declaration, Mishappening & Natural Calamity Undertaking
                                        </span>
                                    </div>
                                    <div className="space-y-3.5 text-[11.5px] leading-relaxed text-neutral-900 pt-1">
                                        {DECLARATION_CLAUSES.map((clause) => (
                                            <div key={clause.title} className="space-y-1">
                                                <p className="font-bold text-black">{clause.title}</p>
                                                <p>{clause.text}</p>
                                            </div>
                                        ))}
                                    </div>
                                </section>

                                {/* OFFICIAL CLOSING BLOCK — matches PDF 1:1 (no extra heading, no border lines, no "Traveler Signature" label) */}
                                <div className="pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                                    <div className="text-xs space-y-1.5 text-neutral-900">
                                        <p>
                                            <span className="font-bold text-black inline-block w-14">Place:</span>
                                            <span>{details.place?.trim() || "—"}</span>
                                        </p>
                                        <p>
                                            <span className="font-bold text-black inline-block w-14">Date:</span>
                                            <span>
                                                {new Date().toLocaleDateString("en-IN", {
                                                    day: "2-digit",
                                                    month: "short",
                                                    year: "numeric",
                                                })}
                                            </span>
                                        </p>
                                        <p>
                                            <span className="font-bold text-black inline-block w-14">Name:</span>
                                            <span>{booking.fullName}</span>
                                        </p>
                                    </div>

                                    <div className="w-full sm:w-56">
                                        <input
                                            id={signatureInputId}
                                            type="file"
                                            accept="image/png,image/jpeg,image/webp"
                                            disabled={uploadingSignature}
                                            onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                e.target.value = "";
                                                if (f) void handleSignatureFile(f);
                                            }}
                                            className="hidden"
                                        />

                                        {signatureUrl ? (
                                            <div className="flex flex-col items-center sm:items-end gap-1.5">
                                                <div className="h-20 w-full flex items-center justify-center sm:justify-end overflow-hidden">
                                                    <img
                                                        src={signatureUrl}
                                                        alt="Uploaded signature"
                                                        className="max-h-full max-w-full object-contain"
                                                    />
                                                </div>
                                                <label
                                                    htmlFor={signatureInputId}
                                                    className="text-[10px] font-semibold text-neutral-600 hover:text-black underline cursor-pointer print:hidden"
                                                >
                                                    {uploadingSignature ? "Uploading..." : "Change signature"}
                                                </label>
                                            </div>
                                        ) : (
                                            <label
                                                htmlFor={signatureInputId}
                                                className={`h-20 w-full border border-dashed border-neutral-400 bg-neutral-50 hover:bg-neutral-100 rounded flex flex-col items-center justify-center text-center cursor-pointer transition-colors px-3 ${
                                                    uploadingSignature ? "opacity-60 pointer-events-none" : ""
                                                }`}
                                            >
                                                {uploadingSignature ? (
                                                    <>
                                                        <Loader2 className="w-4 h-4 text-black animate-spin mb-1" />
                                                        <span className="text-[10px] font-semibold text-black">
                                                            Uploading signature...
                                                        </span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Upload className="w-4 h-4 text-black mb-1" />
                                                        <span className="text-[11px] font-bold text-black">
                                                            Upload Signature
                                                        </span>
                                                        <span className="text-[9.5px] text-neutral-600">
                                                            Plain white paper (PNG/JPG)
                                                        </span>
                                                    </>
                                                )}
                                            </label>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* DIRECT SUBMISSION & DOWNLOAD (Saves Official PDF Copy Automatically to Admin) */}
                        <div className="rounded-xl border border-amber-500/35 bg-amber-500/5 p-4 sm:p-5 space-y-4">
                            {savedPdfCopyId && (progressState === "submitted" || progressState === "verified") && (
                                <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                                    <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
                                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                                        <span>
                                            {progressState === "verified"
                                                ? "Declaration Verified — Official PDF Copy Saved"
                                                : "Submitted — Copy Saved to CONSOUL INDIA Admin"}
                                            {savedPdfAt && (
                                                <span className="font-normal opacity-80 ml-1">
                                                    ({new Date(savedPdfAt).toLocaleString("en-IN")})
                                                </span>
                                            )}
                                        </span>
                                    </div>
                                    <a
                                        href={savedPdfUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-xs font-bold underline inline-flex items-center gap-1"
                                    >
                                        <ExternalLink className="w-3.5 h-3.5" />
                                        View Saved PDF
                                    </a>
                                </div>
                            )}

                            {!isLocked && (
                                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={acceptedTerms}
                                        onChange={(e) => setAcceptedTerms(e.target.checked)}
                                        disabled={submitting}
                                        className="mt-0.5 h-4 w-4 accent-amber-500 rounded shrink-0"
                                    />
                                    <span className="text-xs text-foreground leading-relaxed">
                                        I confirm that all details, Aadhaar card images, passport photograph, and signature above are genuine, and I accept the self-declaration &amp; indemnity clauses. Submitting automatically saves a copy to CONSOUL INDIA admin.
                                    </span>
                                </label>
                            )}

                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-1">
                                <div className="space-y-0.5">
                                    <p className="font-bold text-sm flex items-center gap-2">
                                        {isLocked ? (
                                            <FileCheck2 className="w-4 h-4 text-emerald-500" />
                                        ) : (
                                            <Send className="w-4 h-4 text-amber-500" />
                                        )}
                                        {isLocked
                                            ? "Declaration Verified & Locked"
                                            : missingDownloadItems.length > 0
                                                ? "Complete All Items to Submit"
                                                : progressState === "submitted"
                                                    ? "Resubmit Updated Copy or Download"
                                                    : "Ready to Submit Declaration"}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {isLocked
                                            ? "Your declaration has been verified by the CONSOUL INDIA team. You may download your saved PDF anytime."
                                            : missingDownloadItems.length > 0
                                                ? `Still required: ${missingDownloadItems.join(", ")}.`
                                                : "Submitting saves your official single-page PDF copy straight to the admin portal — no manual printout upload required."}
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                                    {!isLocked && (
                                        <Button
                                            type="button"
                                            onClick={handleSubmitDeclaration}
                                            disabled={!canSubmit}
                                            className="flex-1 sm:flex-initial bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-500 hover:brightness-105 text-black font-bold shadow-md disabled:opacity-50"
                                        >
                                            {submitting ? (
                                                <>
                                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                                    Saving Copy...
                                                </>
                                            ) : (
                                                <>
                                                    <Send className="w-4 h-4 mr-2" />
                                                    {progressState === "submitted" ? "Resubmit Declaration" : "Submit Declaration"}
                                                </>
                                            )}
                                        </Button>
                                    )}
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={handleDownloadPdf}
                                        disabled={!canDownload && !savedPdfCopyId}
                                        className="flex-1 sm:flex-initial shrink-0"
                                    >
                                        {downloadingPdf ? (
                                            <>
                                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                                Building PDF...
                                            </>
                                        ) : (
                                            <>
                                                <Download className="w-4 h-4 mr-2" />
                                                {savedPdfCopyId ? "Download Saved PDF" : "Preview PDF"}
                                            </>
                                        )}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={!canDownload && !savedPdfCopyId}
                                        onClick={() => window.print()}
                                        title="Print page"
                                        className="shrink-0"
                                    >
                                        <Printer className="w-4 h-4" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
            </DialogContent>
        </Dialog>
    );
}
