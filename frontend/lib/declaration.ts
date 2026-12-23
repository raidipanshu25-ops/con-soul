import { type AadhaarBookingFields, getAadhaarUploadState } from "@/frontend/lib/aadhaar";

export type DeclarationStatus = "pending" | "submitted" | "verified" | "rejected";

export type DeclarationProgressState =
    | "verified"
    | "submitted"
    | "rejected"
    | "photo_added"
    | "ready"
    | "needs_aadhaar";

export interface DeclarationDetails {
    parentGuardianName?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    address?: string;
    place?: string;
}

export interface DeclarationSnapshot {
    bookingId: string;
    fullName: string;
    email: string;
    mobileNo: string;
    aadhaarNo?: string;
    tripTitle: string;
    tripDestination?: string;
    tripDates?: string;
    aadhaarFrontImage: string;
    aadhaarBackImage: string;
    passportPhotoUrl: string;
    travelerSignatureUrl: string;
    declarationDetails: DeclarationDetails;
    clausesVersion: string;
    acceptedTermsAt: string;
}

export interface DeclarationBookingFields extends AadhaarBookingFields {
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
    declarationAcceptedAt?: string;
    declarationSnapshot?: DeclarationSnapshot;
    declarationStatus?: DeclarationStatus | string;
    declarationAdminNote?: string;
    declarationVerifiedAt?: string;
}

export const DECLARATION_CLAUSES: { title: string; text: string }[] = [
    {
        title: "1. Voluntary Participation & Travel Risks",
        text: "I confirm my voluntary participation in this group journey organized by CONSOUL INDIA (consoulindia.social), understanding the inherent terrain, weather, altitude, and transit risks of outstation travel.",
    },
    {
        title: "2. Natural Calamities & Unforeseen Circumstances (Force Majeure)",
        text: "CONSOUL INDIA shall not be liable for delays, route changes, or losses caused by landslides, floods, cloudbursts, heavy snow, earthquakes, roadblocks, curfews, strikes, or government advisories. Extra stay, food, or evacuation expenses from such events shall be borne by me.",
    },
    {
        title: "3. Mishappenings, Health & Safety Responsibility",
        text: "I declare that I am medically fit to travel and will follow all instructions of CONSOUL INDIA trip captains. CONSOUL INDIA and its representatives are indemnified against liability for accidental injury, illness, mishappening, or loss/theft of personal belongings.",
    },
    {
        title: "4. Document Authenticity & Code of Conduct",
        text: "I affirm that the Aadhaar card and photograph above are genuine and belong to me, and I agree to follow group discipline and local laws (misconduct may lead to removal without refund).",
    },
];

/**
 * Returns a list of missing mandatory requirements before the declaration PDF can be downloaded.
 */
export function getMissingDeclarationItems(
    booking?: DeclarationBookingFields | null
): string[] {
    if (!booking) {
        return [
            "Aadhaar Card (Front & Back)",
            "Emergency & Guardian Details",
            "Passport Photo",
            "Signature",
        ];
    }
    const missing: string[] = [];
    const aadhaarState = getAadhaarUploadState(booking);
    if (aadhaarState !== "complete") {
        missing.push(
            aadhaarState === "partial"
                ? "Aadhaar Back Side"
                : "Aadhaar Card (Front & Back)"
        );
    }

    const d = booking.declarationDetails || {};
    const phoneDigits = String(d.emergencyContactPhone || "").replace(/\D/g, "");
    const detailsIncomplete =
        !d.parentGuardianName?.trim() ||
        !d.emergencyContactName?.trim() ||
        phoneDigits.length < 10 ||
        !d.address?.trim() ||
        !d.place?.trim();
    if (detailsIncomplete) {
        missing.push("Emergency & Guardian Details");
    }

    if (!booking.passportPhotoUrl?.trim()) {
        missing.push("Passport Photo");
    }
    if (!booking.travelerSignatureUrl?.trim()) {
        missing.push("Signature");
    }
    return missing;
}

/**
 * Derive normalized workflow state for the mandatory traveler self-declaration & verification.
 */
export function getDeclarationState(
    booking?: DeclarationBookingFields | null
): DeclarationProgressState {
    if (!booking) return "needs_aadhaar";
    const hasSavedCopy = Boolean(
        booking.declarationPdfSavedAt ||
        booking.declarationPdfCopyId ||
        booking.signedDeclarationUrl
    );
    if (booking.declarationStatus === "verified" && hasSavedCopy) {
        return "verified";
    }
    if (booking.declarationStatus === "rejected") {
        return "rejected";
    }
    if (hasSavedCopy || booking.declarationStatus === "submitted") {
        return "submitted";
    }
    if (booking.passportPhotoUrl?.trim()) {
        return "photo_added";
    }
    const aadhaarState = getAadhaarUploadState(booking);
    if (aadhaarState === "complete") {
        return "ready";
    }
    return "needs_aadhaar";
}
