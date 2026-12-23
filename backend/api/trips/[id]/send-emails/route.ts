import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { sendBookingConfirmationEmail, sendRemainingPaymentEmail } from "@/backend/lib/email";
import { formatTripDateRange } from "@/backend/lib/booking-email-dispatch";
import { normalizeEmail } from "@/backend/lib/user-lookup";
import { requireAdmin } from "@/backend/lib/auth-guards";

type SendMode = "confirmed" | "remaining" | "both";
const SEND_BATCH_SIZE = 5;

// POST /api/trips/[id]/send-emails — Admin bulk/selective dispatch for confirmation & balance-due emails
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authResult = await requireAdmin();
        if (!authResult.ok) return authResult.response;

        const { id } = await params;
        const body = await request.json().catch(() => ({}));
        const mode: SendMode =
            body?.mode === "confirmed" || body?.mode === "remaining" ? body.mode : "both";
        const selectedIds = Array.isArray(body?.bookingIds)
            ? new Set<string>(body.bookingIds.map((x: unknown) => String(x)))
            : null;

        const tripDoc = await db.collection("trips").doc(id).get();
        if (!tripDoc.exists) {
            return NextResponse.json({ error: "Trip not found" }, { status: 404 });
        }

        const tripData = tripDoc.data() || {};
        const tripName = String(tripData.title || tripData.name || "Your Trip");
        const tripDestination = tripData.destination ? String(tripData.destination) : undefined;
        const tripDates = formatTripDateRange(tripData);

        const bookingsSnap = await db.collection("bookings").where("tripId", "==", id).get();
        const now = new Date().toISOString();

        const targets: Array<{
            docSnap: FirebaseFirestore.QueryDocumentSnapshot;
            b: FirebaseFirestore.DocumentData;
            email: string;
            fullName: string;
            totalAmount: number;
            amountPaid: number;
            emailType: "confirmed" | "remaining";
        }> = [];

        for (const docSnap of bookingsSnap.docs) {
            if (selectedIds && !selectedIds.has(docSnap.id)) continue;

            const b = docSnap.data();
            const status = String(b.status || "");
            if (status === "rejected" || status === "pending") continue;

            const email = normalizeEmail(String(b.email || b.userEmail || ""));
            const fullName = String(b.fullName || b.userName || b.name || "Traveler").trim();
            if (!email) continue;

            const totalAmount = Number(b.amount) || Number(tripData.price) || 0;
            const amountPaid = Number(b.amountPaid) || 0;
            const remaining = Math.max(0, totalAmount - amountPaid);

            const isConfirmed =
                status === "confirmed" && (b.paymentStatus === "paid" || remaining === 0);
            const isRemainingDue =
                !isConfirmed &&
                remaining > 0 &&
                (status === "registrationConfirmed" ||
                    b.paymentStatus === "partial" ||
                    b.paymentStatus === "unpaid");

            if (isConfirmed && (mode === "confirmed" || mode === "both")) {
                targets.push({ docSnap, b, email, fullName, totalAmount, amountPaid, emailType: "confirmed" });
            } else if (isRemainingDue && (mode === "remaining" || mode === "both")) {
                targets.push({ docSnap, b, email, fullName, totalAmount, amountPaid, emailType: "remaining" });
            }
        }

        const results: Array<{
            id: string;
            fullName: string;
            email: string;
            emailType: "confirmed" | "remaining";
            ok: boolean;
            provider?: string;
            error?: string;
        }> = [];

        for (let i = 0; i < targets.length; i += SEND_BATCH_SIZE) {
            const chunk = targets.slice(i, i + SEND_BATCH_SIZE);
            const settled = await Promise.allSettled(
                chunk.map(async (target) => {
                    const { docSnap, b, email, fullName, totalAmount, amountPaid, emailType } = target;
                    try {
                        if (emailType === "confirmed") {
                            const res = await sendBookingConfirmationEmail({
                                email,
                                fullName,
                                tripName,
                                tripDestination,
                                tripDates,
                                amount: totalAmount,
                                amountPaid: amountPaid || totalAmount,
                                status: "confirmed",
                                seatNumber: b.seatNumber ? String(b.seatNumber) : undefined,
                                bookingId: docSnap.id,
                            });
                            await docSnap.ref.update({
                                confirmationEmailSentAt: now,
                                lastEmailType: "confirmed",
                                lastEmailProvider: res?.provider || "smtp",
                                lastEmailAttemptAt: now,
                                lastEmailError: null,
                            });
                            return { id: docSnap.id, fullName, email, emailType, ok: true, provider: res?.provider };
                        }

                        const res = await sendRemainingPaymentEmail({
                            email,
                            fullName,
                            tripName,
                            tripDestination,
                            tripDates,
                            amount: totalAmount,
                            amountPaid,
                            bookingId: docSnap.id,
                        });
                        await docSnap.ref.update({
                            reminderEmailSentAt: now,
                            lastEmailType: "remaining",
                            lastEmailProvider: res?.provider || "smtp",
                            lastEmailAttemptAt: now,
                            lastEmailError: null,
                        });
                        return { id: docSnap.id, fullName, email, emailType, ok: true, provider: res?.provider };
                    } catch (err) {
                        const errMsg = err instanceof Error ? err.message : "Failed to send";
                        await docSnap.ref
                            .update({
                                lastEmailType: emailType,
                                lastEmailAttemptAt: now,
                                lastEmailError: errMsg,
                            })
                            .catch(() => undefined);
                        return { id: docSnap.id, fullName, email, emailType, ok: false, error: errMsg };
                    }
                })
            );

            for (const outcome of settled) {
                if (outcome.status === "fulfilled") {
                    results.push(outcome.value);
                }
            }
        }

        const sentCount = results.filter((r) => r.ok).length;
        const failedCount = results.length - sentCount;

        return NextResponse.json({
            sentCount,
            failedCount,
            totalTargeted: results.length,
            results,
        });
    } catch (error) {
        console.error("[Send Trip Emails] Failed:", error);
        return NextResponse.json(
            { error: "Failed to send trip emails" },
            { status: 500 }
        );
    }
}
