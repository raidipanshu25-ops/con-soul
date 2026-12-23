export type AadhaarUploadState = "complete" | "partial" | "missing";

export interface AadhaarBookingFields {
    aadhaarNo?: string;
    aadhaarImage?: string;
    aadhaarFrontImage?: string;
    aadhaarBackImage?: string;
    aadhaarUploadedAt?: string;
}

/**
 * Resolve normalized Front and Back Aadhaar image URLs, preserving legacy single-image bookings as front side.
 */
export function getAadhaarSides(booking?: AadhaarBookingFields | null): {
    frontUrl: string;
    backUrl: string;
} {
    const frontUrl = (booking?.aadhaarFrontImage || booking?.aadhaarImage || "").trim();
    const backUrl = (booking?.aadhaarBackImage || "").trim();
    return { frontUrl, backUrl };
}

/**
 * Determine whether both sides, only one side, or no Aadhaar images have been uploaded for a booking.
 */
export function getAadhaarUploadState(booking?: AadhaarBookingFields | null): AadhaarUploadState {
    const { frontUrl, backUrl } = getAadhaarSides(booking);
    if (frontUrl && backUrl) return "complete";
    if (frontUrl || backUrl) return "partial";
    return "missing";
}
