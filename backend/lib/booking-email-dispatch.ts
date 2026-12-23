import type { DocumentData, DocumentReference } from "firebase-admin/firestore";
import { sendBookingConfirmationEmail, sendBookingStatusEmail } from "@/backend/lib/email";
import { formatDateIN } from "@/frontend/lib/utils";
import { normalizeEmail } from "@/backend/lib/user-lookup";

export type DispatchableBookingEmailStatus =
    | "confirmed"
    | "registrationConfirmed"
    | "admin_registered"
    | "rejected"
    | "pending";

export interface DispatchBookingEmailResult {
    ok: boolean;
    provider?: "cloudflare" | "smtp";
    messageId?: string;
    error?: string;
}

export function formatTripDateRange(tripData?: DocumentData | null): string | undefined {
    const start = typeof tripData?.startDate === "string" ? tripData.startDate.trim() : "";
    const end = typeof tripData?.endDate === "string" ? tripData.endDate.trim() : "";
    if (start && end) {
        return `${formatDateIN(start)} – ${formatDateIN(end)}`;
    }
    if (start) {
        return formatDateIN(start);
    }
    return undefined;
}

/**
 * Dispatches the appropriate booking email (confirmation, registration, pending-payment,
 * or status update) and records the exact delivery status/error on the booking document.
 * Never throws so callers do not fail a completed payment or database update.
 */
export async function dispatchBookingEmailAndLog(params: {
    bookingRef: DocumentReference;
    bookingId: string;
    email?: string;
    fullName?: string;
    tripData?: DocumentData | null;
    amount: number;
    amountPaid: number;
    status: DispatchableBookingEmailStatus;
    seatNumber?: string;
    note?: string;
    logPrefix?: string;
}): Promise<DispatchBookingEmailResult> {
    const {
        bookingRef,
        bookingId,
        tripData,
        amount,
        amountPaid,
        status,
        seatNumber,
        note,
        logPrefix = "[Booking Email]",
    } = params;

    const recipient = normalizeEmail(String(params.email || ""));
    const fullName = String(params.fullName || "Traveler").trim() || "Traveler";
    const now = new Date().toISOString();

    if (!recipient) {
        const error = "Missing recipient email address";
        console.error(`${logPrefix} Skipped booking ${bookingId}: ${error}`);
        await bookingRef
            .update({
                lastEmailType: status,
                lastEmailAttemptAt: now,
                lastEmailError: error,
            })
            .catch((e) => console.error(`${logPrefix} Failed to log missing email:`, e));
        return { ok: false, error };
    }

    const tripName = String(tripData?.title || tripData?.name || "Your Trip");
    const tripDestination = tripData?.destination ? String(tripData.destination) : undefined;
    const tripDates = formatTripDateRange(tripData);

    try {
        const res =
            status === "confirmed" || status === "registrationConfirmed"
                ? await sendBookingConfirmationEmail({
                      email: recipient,
                      fullName,
                      tripName,
                      tripDestination,
                      tripDates,
                      amount,
                      amountPaid,
                      status,
                      seatNumber,
                      bookingId,
                  })
                : await sendBookingStatusEmail({
                      email: recipient,
                      fullName,
                      tripName,
                      tripDestination,
                      tripDates,
                      amount,
                      amountPaid,
                      status,
                      bookingId,
                      note,
                  });

        const logFields: Record<string, unknown> = {
            lastEmailType: status,
            lastEmailProvider: res.provider,
            lastEmailAttemptAt: now,
            lastEmailError: null,
        };

        if (status === "confirmed") {
            logFields.confirmationEmailSentAt = now;
        } else if (status === "registrationConfirmed" || status === "admin_registered") {
            logFields.registrationEmailSentAt = now;
        } else {
            logFields.statusEmailSentAt = now;
        }

        await bookingRef
            .update(logFields)
            .catch((e) => console.error(`${logPrefix} Failed to log sent status:`, e));

        return { ok: true, provider: res.provider, messageId: res.messageId };
    } catch (err) {
        const error = err instanceof Error ? err.message : "Failed to send email";
        console.error(`${logPrefix} Failed to send ${status} email to ${recipient} for ${bookingId}:`, err);

        await bookingRef
            .update({
                lastEmailType: status,
                lastEmailAttemptAt: now,
                lastEmailError: error,
            })
            .catch((e) => console.error(`${logPrefix} Failed to log email error:`, e));

        return { ok: false, error };
    }
}
