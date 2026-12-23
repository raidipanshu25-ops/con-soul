import crypto from "crypto";

/**
 * Verify a Razorpay payment signature using constant-time HMAC-SHA256 comparison.
 * Returns true if the signature is valid, false otherwise.
 */
export function verifyRazorpaySignature(
    orderId: string,
    paymentId: string,
    signature: string,
    keySecret: string
): boolean {
    if (!orderId || !paymentId || !signature || !keySecret) return false;
    const generatedSignature = crypto
        .createHmac("sha256", keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest("hex");

    const a = Buffer.from(generatedSignature, "utf8");
    const b = Buffer.from(signature, "utf8");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
}

/**
 * Compute authoritative server-side trip total and valid payable options from a Firestore trip doc.
 */
export function computeServerTripPricing(
    tripData: Record<string, any> | undefined,
    transportMode?: string
): {
    totalAmount: number;
    registrationPayable: number | null;
    defaultPayable: number;
} {
    const basePrice = Number(tripData?.price) || 0;
    let totalAmount = basePrice;

    if (tripData?.mode === "train") {
        if (transportMode === "3ac" && Number(tripData?.price_3ac) > 0) {
            totalAmount = Number(tripData.price_3ac);
        } else if (transportMode === "sleeper" && Number(tripData?.price_sleeper) > 0) {
            totalAmount = Number(tripData.price_sleeper);
        } else if (Number(tripData?.price_sleeper) > 0) {
            totalAmount = Number(tripData.price_sleeper);
        }
    }

    const reg = Number(tripData?.registrationAmount);
    const registrationPayable =
        Number.isFinite(reg) && reg >= 1 && reg < totalAmount ? reg : null;

    return {
        totalAmount,
        registrationPayable,
        defaultPayable: registrationPayable ?? totalAmount,
    };
}
