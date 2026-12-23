import { NextRequest, NextResponse } from "next/server";
import { db } from "@/config/firebase";
import { auth } from "@clerk/nextjs/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { sendBookingConfirmationEmail, sendRemainingPaymentEmail } from "@/lib/email";
import { formatTripDateRange } from "@/lib/booking-email-dispatch";
import { normalizeEmail } from "@/lib/user-lookup";

const ALLOWED_ADMIN_ROLES = new Set([
    "super_admin",
    "trip_manager",
    "ambassador_coordinator",
    "support",
]);

type SendMode = "confirmed" | "remaining" | "both";

async function isAuthorizedAdmin(): Promise<boolean> {
    const { userId } = await auth();
    if (userId) return true;

    const session = await getServerSession(authOptions);
    const email = session?.user?.email ? normalizeEmail(session.user.email) : "";
    if (!email) return false;

    const userSnap = await db.collection("users").where("email", "==", email).limit(1).get();
    if (userSnap.empty) return false;
    const role = String(userSnap.docs[0].data()?.role || "");
    return ALLOWED_ADMIN_ROLES.has(role);
}

// POST /api/trips/[id]/send-emails — Admin bulk/selective dispatch for confirmation & balance-due emails
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        if (!(await isAuthorizedAdmin())) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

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

        const results: Array<{
            id: string;
            fullName: string;
            email: string;
            emailType: "confirmed" | "remaining";
            ok: boolean;
            provider?: string;
            error?: string;
        }> = [];

        for (const docSnap of bookingsSnap.docs) {
            if (selectedIds && !selectedIds.has(docSnap.id)) {
                continue;
            }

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
                try {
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
                    results.push({
                        id: docSnap.id,
                        fullName,
                        email,
                        emailType: "confirmed",
                        ok: true,
                        provider: res?.provider,
                    });
                } catch (err) {
                    const errMsg = err instanceof Error ? err.message : "Failed to send";
                    await docSnap.ref
                        .update({
                            lastEmailType: "confirmed",
                            lastEmailAttemptAt: now,
                            lastEmailError: errMsg,
                        })
                        .catch(() => undefined);
                    results.push({
                        id: docSnap.id,
                        fullName,
                        email,
                        emailType: "confirmed",
                        ok: false,
                        error: errMsg,
                    });
                }
            } else if (isRemainingDue && (mode === "remaining" || mode === "both")) {
                try {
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
                    results.push({
                        id: docSnap.id,
                        fullName,
                        email,
                        emailType: "remaining",
                        ok: true,
                        provider: res?.provider,
                    });
                } catch (err) {
                    const errMsg = err instanceof Error ? err.message : "Failed to send";
                    await docSnap.ref
                        .update({
                            lastEmailType: "remaining",
                            lastEmailAttemptAt: now,
                            lastEmailError: errMsg,
                        })
                        .catch(() => undefined);
                    results.push({
                        id: docSnap.id,
                        fullName,
                        email,
                        emailType: "remaining",
                        ok: false,
                        error: errMsg,
                    });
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
            { error: error instanceof Error ? error.message : "Failed to send trip emails" },
            { status: 500 }
        );
    }
}
