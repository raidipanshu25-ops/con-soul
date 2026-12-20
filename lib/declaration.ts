import { type AadhaarBookingFields, getAadhaarUploadState } from "@/lib/aadhaar";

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

export interface DeclarationBookingFields extends AadhaarBookingFields {
    passportPhotoUrl?: string;
    declarationDetails?: DeclarationDetails;
    signedDeclarationUrl?: string;
    signedDeclarationUploadedAt?: string;
    declarationStatus?: DeclarationStatus | string;
    declarationAdminNote?: string;
    declarationVerifiedAt?: string;
}

export const DECLARATION_CLAUSES: { title: string; text: string }[] = [
    {
        title: "1. Voluntary Participation & Inherent Travel Risks",
        text: "I confirm that I am voluntarily participating in this expedition/group journey organized by CONSOUL INDIA (consoulindia.social). I understand that outstation, mountain, adventure, and transit travel carry inherent risks related to terrain, weather, altitude, and road conditions.",
    },
    {
        title: "2. Natural Calamities & Unforeseen Circumstances (Force Majeure)",
        text: "I agree that any natural calamity or unforeseen circumstance beyond human or organizer control—including landslides, floods, cloudbursts, snowfall, earthquakes, extreme weather, roadblocks, curfews, strikes, route diversions, or government advisories—shall not create financial or legal liability on CONSOUL INDIA. Any extra stay, food, transport, or evacuation expenses arising therefrom shall be borne by me.",
    },
    {
        title: "3. Mishappenings, Health & Personal Safety Responsibility",
        text: "I declare that I am medically fit to travel and will strictly follow all instructions of CONSOUL INDIA trip captains and coordinators. CONSOUL INDIA and its representatives shall not be held liable for any injury, illness, accident, mishappening, medical emergency, or loss/damage/theft of personal belongings occurring during the trip.",
    },
    {
        title: "4. Document Authenticity & Code of Conduct",
        text: "I affirm that the Aadhaar Card and passport photograph attached to this declaration are authentic and belong to me. I undertake to maintain respectful conduct, follow local laws, and comply with trip safety policies; any violation may result in immediate removal from the trip without refund.",
    },
];

/**
 * Derive normalized workflow state for the optional traveler self-declaration & signed copy verification.
 */
export function getDeclarationState(
    booking?: DeclarationBookingFields | null
): DeclarationProgressState {
    if (!booking) return "needs_aadhaar";
    if (booking.declarationStatus === "verified" && booking.signedDeclarationUrl) {
        return "verified";
    }
    if (booking.declarationStatus === "rejected") {
        return "rejected";
    }
    if (booking.signedDeclarationUrl || booking.declarationStatus === "submitted") {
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
