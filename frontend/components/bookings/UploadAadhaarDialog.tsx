"use client";

import { useEffect, useState } from "react";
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
import { uploadImageToImgBB } from "@/frontend/lib/imgbb";
import { CheckCircle2, CreditCard, Loader2, Shield, Upload, X } from "lucide-react";

type AadhaarSide = "front" | "back";

export interface UploadedAadhaarResult {
    id: string;
    aadhaarNo: string;
    aadhaarFrontImage: string;
    aadhaarBackImage: string;
    aadhaarImage: string;
    aadhaarUploadedAt: string;
}

interface UploadAadhaarDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    bookingId: string;
    tripTitle?: string;
    travelerName?: string;
    initialAadhaarNo?: string;
    initialFrontUrl?: string;
    initialBackUrl?: string;
    darkSurface?: boolean;
    onSuccess?: (result: UploadedAadhaarResult) => void;
}

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

const SIDE_SLOTS: {
    side: AadhaarSide;
    title: string;
    subtitle: string;
}[] = [
    {
        side: "front",
        title: "Aadhaar Front Side *",
        subtitle: "Photo, Name, DOB & 12-digit number",
    },
    {
        side: "back",
        title: "Aadhaar Back Side *",
        subtitle: "Address details & QR code",
    },
];

/**
 * Reusable dialog to upload or replace both Front and Back Aadhaar card images for an existing booking.
 */
export function UploadAadhaarDialog({
    open,
    onOpenChange,
    bookingId,
    tripTitle,
    travelerName,
    initialAadhaarNo = "",
    initialFrontUrl = "",
    initialBackUrl = "",
    darkSurface = false,
    onSuccess,
}: UploadAadhaarDialogProps) {
    const [aadhaarNo, setAadhaarNo] = useState(initialAadhaarNo);
    const [urls, setUrls] = useState<Record<AadhaarSide, string>>({
        front: initialFrontUrl,
        back: initialBackUrl,
    });
    const [uploading, setUploading] = useState<Record<AadhaarSide, boolean>>({
        front: false,
        back: false,
    });
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!open) return;
        setAadhaarNo(initialAadhaarNo || "");
        setUrls({
            front: initialFrontUrl || "",
            back: initialBackUrl || "",
        });
        setUploading({ front: false, back: false });
    }, [open, bookingId, initialAadhaarNo, initialFrontUrl, initialBackUrl]);

    const isUploadingAny = uploading.front || uploading.back;
    const canSubmit = Boolean(urls.front && urls.back) && !isUploadingAny && !saving;

    const handleFileSelect = async (
        side: AadhaarSide,
        e: React.ChangeEvent<HTMLInputElement>
    ) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            toast({
                title: "Invalid File",
                description: "Please select an image file (JPG, PNG, or WebP).",
                variant: "destructive",
            });
            return;
        }

        if (file.size > MAX_FILE_SIZE_BYTES) {
            toast({
                title: "File Too Large",
                description: "Please choose an image smaller than 15 MB.",
                variant: "destructive",
            });
            return;
        }

        setUploading((prev) => ({ ...prev, [side]: true }));
        try {
            const result = await uploadImageToImgBB(file);
            setUrls((prev) => ({ ...prev, [side]: result.url }));
            toast({
                title: `${side === "front" ? "Front" : "Back"} Side Uploaded`,
                description: "Image ready. Click Save Both Sides once both photos are uploaded.",
            });
        } catch (error: unknown) {
            toast({
                title: "Upload Failed",
                description:
                    error instanceof Error
                        ? error.message
                        : "Could not upload image. Please try again.",
                variant: "destructive",
            });
        } finally {
            setUploading((prev) => ({ ...prev, [side]: false }));
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!urls.front || !urls.back) {
            toast({
                title: "Both Sides Required",
                description: "Please upload both the Front and Back side of your Aadhaar card.",
                variant: "destructive",
            });
            return;
        }

        const trimmedNo = aadhaarNo.trim();
        if (trimmedNo && !/^\d{12}$/.test(trimmedNo)) {
            toast({
                title: "Invalid Aadhaar Number",
                description: "Aadhaar number must be exactly 12 digits.",
                variant: "destructive",
            });
            return;
        }

        setSaving(true);
        try {
            const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/aadhaar`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    aadhaarFrontImage: urls.front,
                    aadhaarBackImage: urls.back,
                    aadhaarNo: trimmedNo || undefined,
                }),
            });

            const payload = await res.json();
            if (!res.ok) {
                throw new Error(payload.error || "Failed to save Aadhaar details");
            }

            toast({
                title: "Aadhaar Saved",
                description: "Both front and back sides of your Aadhaar card have been saved.",
            });

            onSuccess?.(payload.data);
            onOpenChange(false);
        } catch (error: unknown) {
            toast({
                title: "Save Failed",
                description:
                    error instanceof Error ? error.message : "Could not save Aadhaar details.",
                variant: "destructive",
            });
        } finally {
            setSaving(false);
        }
    };

    const surfaceClass = darkSurface
        ? "bg-zinc-950 border-white/10 text-white"
        : "bg-background border-border text-foreground";
    const mutedTextClass = darkSurface ? "text-gray-400" : "text-muted-foreground";
    const slotBorderClass = darkSurface
        ? "border-white/15 bg-white/5 hover:border-orange-500/70"
        : "border-border bg-muted/30 hover:border-orange-500";
    const inputClass = darkSurface
        ? "bg-white/5 border-white/10 text-white placeholder:text-gray-500"
        : "bg-background border-border text-foreground";

    return (
        <Dialog open={open} onOpenChange={(next) => !saving && !isUploadingAny && onOpenChange(next)}>
            <DialogContent className={`${surfaceClass} max-w-2xl max-h-[92vh] overflow-y-auto`}>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Shield className="w-5 h-5 text-orange-500" />
                        Upload Aadhaar Card (Both Sides)
                    </DialogTitle>
                    <DialogDescription className={mutedTextClass}>
                        {tripTitle
                            ? `For ${travelerName ? `${travelerName} — ` : ""}${tripTitle}. Upload clear photos of both front and back sides for ticket & hotel check-in verification.`
                            : "Upload clear photos of both front and back sides of your Aadhaar card for ticket & check-in verification."}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSave} className="space-y-5 pt-2">
                    <div className="space-y-1.5">
                        <Label htmlFor={`aadhaar-no-${bookingId}`} className="text-xs font-semibold uppercase tracking-wider">
                            Aadhaar Number (12 Digits{initialAadhaarNo ? "" : " — Recommended"})
                        </Label>
                        <div className="relative">
                            <CreditCard className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${mutedTextClass}`} />
                            <Input
                                id={`aadhaar-no-${bookingId}`}
                                value={aadhaarNo}
                                onChange={(e) => setAadhaarNo(e.target.value.replace(/\D/g, "").slice(0, 12))}
                                placeholder="Enter 12-digit Aadhaar number"
                                inputMode="numeric"
                                maxLength={12}
                                disabled={saving}
                                className={`pl-9 font-mono tracking-wider ${inputClass}`}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {SIDE_SLOTS.map(({ side, title, subtitle }) => {
                            const imageUrl = urls[side];
                            const isBusy = uploading[side];
                            const inputId = `aadhaar-${side}-${bookingId}`;

                            return (
                                <div key={side} className="space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <Label className="text-xs font-semibold uppercase tracking-wider">
                                            {title}
                                        </Label>
                                        {imageUrl && (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-500">
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                Uploaded
                                            </span>
                                        )}
                                    </div>

                                    {imageUrl ? (
                                        <div className={`relative group rounded-xl border overflow-hidden h-48 ${darkSurface ? "border-white/15 bg-black/60" : "border-border bg-muted/20"}`}>
                                            <img
                                                src={imageUrl}
                                                alt={`Aadhaar ${side} side`}
                                                className="w-full h-full object-contain p-1"
                                            />
                                            <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/80 to-transparent flex items-center justify-between gap-2">
                                                <label
                                                    htmlFor={inputId}
                                                    className="text-xs font-semibold text-white bg-white/15 hover:bg-white/25 px-2.5 py-1 rounded-md cursor-pointer transition-colors"
                                                >
                                                    {isBusy ? "Uploading..." : "Replace"}
                                                </label>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="destructive"
                                                    disabled={isBusy || saving}
                                                    onClick={() => setUrls((prev) => ({ ...prev, [side]: "" }))}
                                                    className="h-7 px-2"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </Button>
                                            </div>
                                            <input
                                                id={inputId}
                                                type="file"
                                                accept="image/*"
                                                onChange={(e) => handleFileSelect(side, e)}
                                                disabled={isBusy || saving}
                                                className="hidden"
                                            />
                                        </div>
                                    ) : (
                                        <div>
                                            <input
                                                id={inputId}
                                                type="file"
                                                accept="image/*"
                                                onChange={(e) => handleFileSelect(side, e)}
                                                disabled={isBusy || saving}
                                                className="hidden"
                                            />
                                            <label
                                                htmlFor={inputId}
                                                className={`flex flex-col items-center justify-center text-center w-full h-48 px-4 rounded-xl border-2 border-dashed cursor-pointer transition-colors ${slotBorderClass} ${isBusy ? "opacity-60 pointer-events-none" : ""}`}
                                            >
                                                {isBusy ? (
                                                    <>
                                                        <Loader2 className="w-8 h-8 text-orange-500 animate-spin mb-2" />
                                                        <span className="text-xs font-semibold">Uploading {side} side...</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <div className="w-11 h-11 rounded-full bg-orange-500/10 border border-orange-500/25 flex items-center justify-center mb-2.5">
                                                            <Upload className="w-5 h-5 text-orange-500" />
                                                        </div>
                                                        <span className="text-sm font-semibold">
                                                            Click to upload {side === "front" ? "Front" : "Back"}
                                                        </span>
                                                        <span className={`text-[11px] mt-1 ${mutedTextClass}`}>
                                                            {subtitle}
                                                        </span>
                                                    </>
                                                )}
                                            </label>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    <DialogFooter className="gap-2 pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={saving || isUploadingAny}
                            className={darkSurface ? "border-white/15 bg-transparent text-gray-300 hover:bg-white/10" : ""}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={!canSubmit}
                            className="bg-orange-500 hover:bg-orange-600 text-white font-semibold"
                        >
                            {saving ? (
                                <span className="flex items-center gap-2">
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Saving...
                                </span>
                            ) : (
                                "Save Both Sides"
                            )}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
