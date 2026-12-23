import nodemailer from "nodemailer";

function cleanEnv(value?: string): string {
    return (value || "").trim().replace(/^["']|["']$/g, "");
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

const DEFAULT_FROM_NAME = "CONSOUL INDIA Travel";
const DEFAULT_CONTACT_EMAIL = "contact@consoulindia.social";
const DEFAULT_VERIFIED_INBOX = "consoulindia@gmail.com";

function getAppUrl(): string {
    return (cleanEnv(process.env.NEXT_PUBLIC_APP_URL) || "https://consoulindia.social").replace(/\/+$/, "");
}

function getSmtpTransporter() {
    const user = cleanEnv(process.env.NEXT_EMAIL_ADD);
    const pass = cleanEnv(process.env.NEXT_EMAIL_SMTP);
    if (!user || !pass) return null;

    return {
        user,
        transporter: nodemailer.createTransport({
            service: "gmail",
            auth: { user, pass },
        }),
    };
}

function htmlToPlainText(html: string): string {
    return html
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<\/(p|div|tr|h[1-6]|li)>/gi, "\n")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

export interface TransactionalEmailOptions {
    to: string | string[];
    subject: string;
    html: string;
    text?: string;
    replyTo?: string;
    fromAddress?: string;
    fromName?: string;
}

/**
 * Send transactional email via Cloudflare Email Sending REST API (`contact@consoulindia.social`)
 * with automatic fallback to Gmail SMTP when Cloudflare token is absent or restricted to verified recipients.
 */
export async function sendTransactionalEmail(
    options: TransactionalEmailOptions
): Promise<{ provider: "cloudflare" | "smtp"; messageId?: string }> {
    const recipients = (Array.isArray(options.to) ? options.to : [options.to])
        .map((r) => r.trim())
        .filter(Boolean);

    if (recipients.length === 0) {
        throw new Error("At least one recipient email address is required");
    }

    const fromAddress =
        options.fromAddress ||
        cleanEnv(process.env.EMAIL_FROM_ADDRESS) ||
        DEFAULT_CONTACT_EMAIL;
    const fromName =
        options.fromName ||
        cleanEnv(process.env.EMAIL_FROM_NAME) ||
        DEFAULT_FROM_NAME;
    const replyTo =
        options.replyTo ||
        cleanEnv(process.env.EMAIL_REPLY_TO) ||
        DEFAULT_CONTACT_EMAIL;
    const text = options.text?.trim() || htmlToPlainText(options.html);
    const safeSubject = options.subject.replace(/[\r\n]+/g, " ").trim();

    const cfAccountId = cleanEnv(process.env.CLOUDFLARE_ACCOUNT_ID);
    const cfToken = cleanEnv(process.env.CLOUDFLARE_EMAIL_API_TOKEN);
    const smtp = getSmtpTransporter();

    if (cfAccountId && cfToken) {
        const res = await fetch(
            `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/email/sending/send`,
            {
                method: "POST",
                signal: AbortSignal.timeout(10000),
                headers: {
                    Authorization: `Bearer ${cfToken}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    from: { address: fromAddress, name: fromName },
                    to: recipients,
                    reply_to: replyTo,
                    subject: safeSubject,
                    html: options.html,
                    text,
                }),
            }
        );

        const payload = await res.json().catch(() => null);
        if (res.ok && payload?.success) {
            return {
                provider: "cloudflare",
                messageId: payload?.result?.message_id,
            };
        }

        const errCode = payload?.errors?.[0]?.message || `HTTP ${res.status}`;
        if (!smtp) {
            throw new Error(`Cloudflare Email Sending failed (${errCode})`);
        }

        console.warn(
            `[Email] Cloudflare Email Sending unavailable (${errCode}); falling back to SMTP.`
        );
    }

    if (!smtp) {
        throw new Error(
            "Email credentials missing. Set CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_EMAIL_API_TOKEN or NEXT_EMAIL_ADD + NEXT_EMAIL_SMTP."
        );
    }

    const info = await smtp.transporter.sendMail({
        from: `"${fromName}" <${smtp.user}>`,
        to: recipients.join(", "),
        replyTo,
        subject: safeSubject,
        html: options.html,
        text,
    });

    return {
        provider: "smtp",
        messageId: info.messageId,
    };
}

interface BookingEmailParams {
    email: string;
    fullName: string;
    tripName: string;
    tripDestination?: string;
    tripDates?: string;
    amount: number;
    amountPaid: number;
    status: "registrationConfirmed" | "confirmed";
    seatNumber?: string;
    bookingId: string;
}

export async function sendBookingConfirmationEmail(params: BookingEmailParams) {
    const {
        email,
        fullName,
        tripName,
        tripDestination,
        tripDates,
        amount,
        amountPaid,
        status,
        seatNumber,
        bookingId,
    } = params;

    const appUrl = getAppUrl();
    const logoUrl = `${appUrl}/images/logo.png`;

    const isFullyConfirmed = status === "confirmed";
    const remainingAmount = Math.max(0, amount - amountPaid);

    const safeName = escapeHtml(fullName || "Traveler");
    const safeTrip = escapeHtml(tripName || "Your Trip");
    const safeDest = tripDestination ? escapeHtml(tripDestination) : "";
    const safeDates = tripDates ? escapeHtml(tripDates) : "";
    const safeSeat = seatNumber ? escapeHtml(seatNumber) : "";
    const safeBookingRef = escapeHtml(bookingId.slice(0, 8).toUpperCase());

    const statusLabel = isFullyConfirmed ? "Booking Confirmed ✓" : "Registration Confirmed ✓";
    const statusColor = isFullyConfirmed ? "#16a34a" : "#d97706";
    const statusBg = isFullyConfirmed ? "#f0fdf4" : "#fffbeb";

    const subject = isFullyConfirmed
        ? `🎉 Booking Confirmed – ${tripName} | CONSOUL INDIA Travel`
        : `✅ Registration Received – ${tripName} | CONSOUL INDIA Travel`;

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0a0a0a;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a0a;padding:30px 0;">
    <tr>
      <td align="center">
        <table width="620" cellpadding="0" cellspacing="0" style="background-color:#111111;border-radius:16px;overflow:hidden;border:1px solid #2a2a2a;max-width:620px;width:100%;">

          <!-- HEADER -->
          <tr>
            <td style="background:linear-gradient(135deg,#1a1a1a 0%,#0a0a0a 100%);padding:32px 40px;text-align:center;border-bottom:1px solid #2a2a2a;">
              <img src="${logoUrl}" alt="CONSOUL INDIA Travel" width="60" height="60" style="border-radius:50%;object-fit:contain;background-color:#ffffff;padding:2px;border:2px solid rgba(255,255,255,0.3);margin:0 auto 12px auto;display:block;" />
              <h1 style="margin:0;font-size:24px;font-weight:700;color:#D4AF37;letter-spacing:2px;text-transform:uppercase;">CONSOUL INDIA Travel</h1>
              <p style="margin:4px 0 0;font-size:12px;color:#888;letter-spacing:1px;text-transform:uppercase;">Experience the Journey</p>
            </td>
          </tr>

          <!-- STATUS BADGE -->
          <tr>
            <td style="padding:28px 40px 0;text-align:center;">
              <div style="display:inline-block;background-color:${statusBg};color:${statusColor};border:1px solid ${statusColor};border-radius:50px;padding:8px 24px;font-size:14px;font-weight:700;letter-spacing:0.5px;">
                ${statusLabel}
              </div>
            </td>
          </tr>

          <!-- GREETING -->
          <tr>
            <td style="padding:24px 40px 0;">
              <h2 style="margin:0 0 8px;font-size:22px;color:#ffffff;font-weight:600;">Hey ${safeName}! 👋</h2>
              <p style="margin:0;font-size:15px;color:#aaaaaa;line-height:1.6;">
                ${isFullyConfirmed
                    ? "Fantastic news! Your booking is fully confirmed. Get ready for an incredible adventure with CONSOUL INDIA Travel!"
                    : "Great news! We've received your registration. Your spot is reserved — complete your remaining payment to lock in your booking."
                }
              </p>
            </td>
          </tr>

          <!-- TRIP DETAILS CARD -->
          <tr>
            <td style="padding:24px 40px 0;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:linear-gradient(135deg,#1a1600 0%,#1a1a1a 100%);border:1px solid #D4AF3740;border-radius:12px;overflow:hidden;">
                <tr>
                  <td style="padding:20px 24px;border-bottom:1px solid #2a2a2a;">
                    <p style="margin:0 0 4px;font-size:11px;color:#D4AF37;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Trip</p>
                    <p style="margin:0;font-size:18px;color:#ffffff;font-weight:700;">${safeTrip}</p>
                    ${safeDest ? `<p style="margin:4px 0 0;font-size:13px;color:#888;">📍 ${safeDest}</p>` : ""}
                    ${safeDates ? `<p style="margin:4px 0 0;font-size:13px;color:#888;">📅 ${safeDates}</p>` : ""}
                  </td>
                </tr>
                <tr>
                  <td style="padding:16px 24px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding:6px 0;">
                          <span style="font-size:13px;color:#888;">Booking ID</span>
                        </td>
                        <td style="padding:6px 0;text-align:right;">
                          <span style="font-size:13px;color:#ffffff;font-family:monospace;">#${safeBookingRef}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:6px 0;">
                          <span style="font-size:13px;color:#888;">Total Amount</span>
                        </td>
                        <td style="padding:6px 0;text-align:right;">
                          <span style="font-size:13px;color:#ffffff;font-weight:600;">₹${amount.toLocaleString("en-IN")}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:6px 0;">
                          <span style="font-size:13px;color:#888;">Amount Paid</span>
                        </td>
                        <td style="padding:6px 0;text-align:right;">
                          <span style="font-size:13px;color:#D4AF37;font-weight:700;">₹${amountPaid.toLocaleString("en-IN")}</span>
                        </td>
                      </tr>
                      ${!isFullyConfirmed && remainingAmount > 0 ? `
                      <tr>
                        <td style="padding:6px 0;">
                          <span style="font-size:13px;color:#888;">Remaining Balance</span>
                        </td>
                        <td style="padding:6px 0;text-align:right;">
                          <span style="font-size:13px;color:#f87171;font-weight:600;">₹${remainingAmount.toLocaleString("en-IN")}</span>
                        </td>
                      </tr>
                      ` : ""}
                      ${safeSeat ? `
                      <tr>
                        <td style="padding:6px 0;">
                          <span style="font-size:13px;color:#888;">Seat Number</span>
                        </td>
                        <td style="padding:6px 0;text-align:right;">
                          <span style="font-size:15px;color:#D4AF37;font-weight:800;background:#1a1600;padding:2px 12px;border-radius:6px;border:1px solid #D4AF3750;">🪑 ${safeSeat}</span>
                        </td>
                      </tr>
                      ` : ""}
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- CTA BUTTON -->
          <tr>
            <td style="padding:24px 40px 0;text-align:center;">
              <a href="${appUrl}/my-trips/${encodeURIComponent(bookingId)}" style="display:inline-block;background:linear-gradient(135deg,#D4AF37,#b8941e);color:#000000;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:700;letter-spacing:0.5px;">
                View My Booking →
              </a>
            </td>
          </tr>

          ${!isFullyConfirmed ? `
          <!-- REMINDER BOX -->
          <tr>
            <td style="padding:24px 40px 0;">
              <div style="background-color:#1a1600;border:1px solid #D4AF3730;border-left:3px solid #D4AF37;border-radius:8px;padding:14px 18px;">
                <p style="margin:0;font-size:13px;color:#D4AF37;font-weight:600;">⚠️ Action Required</p>
                <p style="margin:6px 0 0;font-size:13px;color:#aaaaaa;line-height:1.5;">
                  Please complete your remaining payment of <strong style="color:#ffffff;">₹${remainingAmount.toLocaleString("en-IN")}</strong> before the trip departure to confirm your seat.
                </p>
              </div>
            </td>
          </tr>
          ` : ""}

          <!-- REFUND POLICY NOTE -->
          <tr>
            <td style="padding:16px 40px 0;">
              <div style="background-color:#111111;border:1px solid #2a2a2a;border-radius:8px;padding:12px 16px;">
                <p style="margin:0;font-size:12px;color:#888888;line-height:1.4;">
                  <strong style="color:#D4AF37;">Cancellation & Refund Policy:</strong> Cancellations between 15 to 10 days prior to departure receive 10% refund of registration fee. Cancellations less than 10 days before the trip are non-refundable.
                </p>
              </div>
            </td>
          </tr>

          <!-- FOOTER -->
          <tr>
            <td style="padding:32px 40px;text-align:center;border-top:1px solid #2a2a2a;margin-top:28px;">
              <p style="margin:0 0 8px;font-size:13px;color:#555;">Need help? Contact us at</p>
              <a href="mailto:contact@consoulindia.social" style="color:#D4AF37;font-size:13px;text-decoration:none;">contact@consoulindia.social</a>
              <p style="margin:16px 0 0;font-size:11px;color:#444;">© ${new Date().getFullYear()} CONSOUL INDIA Travel. All rights reserved.</p>
              <p style="margin:4px 0 0;font-size:11px;color:#333;">Reply directly or reach out to contact@consoulindia.social.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const result = await sendTransactionalEmail({
        to: email,
        subject,
        html,
    });

    console.log(`[Booking Email] ${status} email sent to ${email} for booking ${bookingId}`);
    return result;
}

export interface RemainingPaymentEmailParams {
    email: string;
    fullName: string;
    tripName: string;
    tripDestination?: string;
    tripDates?: string;
    amount: number;
    amountPaid: number;
    bookingId: string;
}

export async function sendRemainingPaymentEmail(params: RemainingPaymentEmailParams) {
    const {
        email,
        fullName,
        tripName,
        tripDestination,
        tripDates,
        amount,
        amountPaid,
        bookingId,
    } = params;

    const appUrl = getAppUrl();
    const logoUrl = `${appUrl}/images/logo.png`;
    const remainingAmount = Math.max(0, amount - amountPaid);
    const payUrl = `${appUrl}/my-trips/${encodeURIComponent(bookingId)}`;

    const safeName = escapeHtml(fullName || "Traveler");
    const safeTrip = escapeHtml(tripName || "Your Trip");
    const safeDest = tripDestination ? escapeHtml(tripDestination) : "";
    const safeDates = tripDates ? escapeHtml(tripDates) : "";

    const subject = `💳 Pay Remaining ₹${remainingAmount.toLocaleString("en-IN")} – ${tripName} | CONSOUL INDIA Travel`;

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0a0a0a;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a0a;padding:30px 0;">
    <tr>
      <td align="center">
        <table width="620" cellpadding="0" cellspacing="0" style="background-color:#111111;border-radius:16px;overflow:hidden;border:1px solid #2a2a2a;max-width:620px;width:100%;">
          <tr>
            <td style="background:linear-gradient(135deg,#1a1a1a 0%,#0a0a0a 100%);padding:32px 40px;text-align:center;border-bottom:1px solid #2a2a2a;">
              <img src="${logoUrl}" alt="CONSOUL INDIA Travel" width="60" height="60" style="border-radius:50%;object-fit:contain;background-color:#ffffff;padding:2px;border:2px solid rgba(255,255,255,0.3);margin:0 auto 12px auto;display:block;" />
              <h1 style="margin:0;font-size:24px;font-weight:700;color:#D4AF37;letter-spacing:2px;text-transform:uppercase;">CONSOUL INDIA Travel</h1>
              <p style="margin:4px 0 0;font-size:12px;color:#888;letter-spacing:1px;text-transform:uppercase;">Complete Your Booking</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 40px 0;text-align:center;">
              <div style="display:inline-block;background-color:#fffbeb;color:#d97706;border:1px solid #d97706;border-radius:50px;padding:8px 24px;font-size:14px;font-weight:700;letter-spacing:0.5px;">
                Remaining Balance Due
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 40px 0;">
              <h2 style="margin:0 0 8px;font-size:22px;color:#ffffff;font-weight:600;">Hey ${safeName}!</h2>
              <p style="margin:0;font-size:15px;color:#aaaaaa;line-height:1.6;">
                Your registration slot for <strong style="color:#ffffff;">${safeTrip}</strong> is active. Please pay your remaining balance of <strong style="color:#D4AF37;">₹${remainingAmount.toLocaleString("en-IN")}</strong> to confirm your final seat and ticket allotment before departure.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 40px 0;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:linear-gradient(135deg,#1a1600 0%,#1a1a1a 100%);border:1px solid #D4AF3740;border-radius:12px;overflow:hidden;">
                <tr>
                  <td style="padding:20px 24px;border-bottom:1px solid #2a2a2a;">
                    <p style="margin:0 0 4px;font-size:11px;color:#D4AF37;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Trip</p>
                    <p style="margin:0;font-size:18px;color:#ffffff;font-weight:700;">${safeTrip}</p>
                    ${safeDest ? `<p style="margin:4px 0 0;font-size:13px;color:#888;">📍 ${safeDest}</p>` : ""}
                    ${safeDates ? `<p style="margin:4px 0 0;font-size:13px;color:#888;">📅 ${safeDates}</p>` : ""}
                  </td>
                </tr>
                <tr>
                  <td style="padding:16px 24px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding:6px 0;"><span style="font-size:13px;color:#888;">Booking ID</span></td>
                        <td style="padding:6px 0;text-align:right;"><span style="font-size:13px;color:#ffffff;font-family:monospace;">#${escapeHtml(bookingId.slice(0, 8).toUpperCase())}</span></td>
                      </tr>
                      <tr>
                        <td style="padding:6px 0;"><span style="font-size:13px;color:#888;">Total Package</span></td>
                        <td style="padding:6px 0;text-align:right;"><span style="font-size:13px;color:#ffffff;font-weight:600;">₹${amount.toLocaleString("en-IN")}</span></td>
                      </tr>
                      <tr>
                        <td style="padding:6px 0;"><span style="font-size:13px;color:#888;">Registration Paid</span></td>
                        <td style="padding:6px 0;text-align:right;"><span style="font-size:13px;color:#22c55e;font-weight:700;">₹${amountPaid.toLocaleString("en-IN")}</span></td>
                      </tr>
                      <tr>
                        <td style="padding:10px 0 4px;border-top:1px solid #2a2a2a;"><span style="font-size:14px;color:#D4AF37;font-weight:700;">Remaining Amount Due</span></td>
                        <td style="padding:10px 0 4px;border-top:1px solid #2a2a2a;text-align:right;"><span style="font-size:16px;color:#f87171;font-weight:800;">₹${remainingAmount.toLocaleString("en-IN")}</span></td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 40px 0;text-align:center;">
              <a href="${payUrl}" style="display:inline-block;background:linear-gradient(135deg,#D4AF37,#b8941e);color:#000000;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:700;letter-spacing:0.5px;">
                Pay Remaining ₹${remainingAmount.toLocaleString("en-IN")} →
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 40px;text-align:center;border-top:1px solid #2a2a2a;margin-top:28px;">
              <p style="margin:0 0 8px;font-size:13px;color:#555;">Need help or already paid via UPI/cash? Contact us at</p>
              <a href="mailto:contact@consoulindia.social" style="color:#D4AF37;font-size:13px;text-decoration:none;">contact@consoulindia.social</a>
              <p style="margin:16px 0 0;font-size:11px;color:#444;">© ${new Date().getFullYear()} CONSOUL INDIA Travel. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const result = await sendTransactionalEmail({
        to: email,
        subject,
        html,
    });

    console.log(`[Remaining Payment Email] Sent to ${email} for booking ${bookingId} (due ₹${remainingAmount})`);
    return result;
}

export interface TrainTicketEmailParams {
    email: string;
    tripName: string;
    tripDestination: string;
    passengerName: string;
    passengerAge: number;
    seatNumber: string;
    bookingId?: string;
}

export async function sendTrainTicketEmail(params: TrainTicketEmailParams) {
    const {
        email,
        tripName,
        tripDestination,
        passengerName,
        passengerAge,
        seatNumber,
        bookingId,
    } = params;

    const appUrl = getAppUrl();
    const logoUrl = `${appUrl}/images/logo.png`;

    const safeTrip = escapeHtml(tripName || "Your Trip");
    const safeDest = escapeHtml(tripDestination || "");
    const safePassenger = escapeHtml(passengerName || "Traveler");
    const safeSeat = escapeHtml(seatNumber || "");

    const subject = `🎫 Train Ticket Allotted – ${tripName} | CONSOUL INDIA Travel`;

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0a0a0a;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a0a;padding:30px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color:#111111;border-radius:16px;overflow:hidden;border:1px solid #2a2a2a;max-width:600px;width:100%;">

          <!-- HEADER -->
          <tr>
            <td style="background:linear-gradient(135deg,#1a1a1a 0%,#0a0a0a 100%);padding:32px 40px;text-align:center;border-bottom:1px solid #2a2a2a;">
              <img src="${logoUrl}" alt="CONSOUL INDIA Travel" width="60" height="60" style="border-radius:50%;object-fit:contain;background-color:#ffffff;padding:2px;border:2px solid rgba(255,255,255,0.3);margin:0 auto 12px auto;display:block;" />
              <h1 style="margin:0;font-size:24px;font-weight:700;color:#D4AF37;letter-spacing:2px;text-transform:uppercase;">CONSOUL INDIA</h1>
            </td>
          </tr>

          <!-- SUBHEADER -->
          <tr>
            <td style="padding:28px 40px 0;text-align:center;">
              <h2 style="margin:0 0 8px;font-size:20px;color:#ffffff;font-weight:600;">${safeTrip}</h2>
              ${safeDest ? `<p style="margin:0;font-size:15px;color:#aaaaaa;letter-spacing:1px;text-transform:uppercase;">📍 ${safeDest}</p>` : ""}
            </td>
          </tr>

          <!-- TICKET DETAILS -->
          <tr>
            <td style="padding:32px 40px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:linear-gradient(135deg,#1a1600 0%,#1a1a1a 100%);border:1px solid #D4AF3740;border-radius:12px;overflow:hidden;">
                <tr>
                  <td style="padding:20px 24px;border-bottom:1px solid #2a2a2a;text-align:center;">
                    <p style="margin:0 0 4px;font-size:11px;color:#D4AF37;text-transform:uppercase;letter-spacing:2px;font-weight:600;">Passenger Ticket</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:24px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding:8px 0;width:40%;">
                          <span style="font-size:14px;color:#888;text-transform:uppercase;letter-spacing:1px;">Passenger Name</span>
                        </td>
                        <td style="padding:8px 0;text-align:right;">
                          <span style="font-size:16px;color:#ffffff;font-weight:600;">${safePassenger}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:8px 0;border-bottom:1px solid #2a2a2a;">
                          <span style="font-size:14px;color:#888;text-transform:uppercase;letter-spacing:1px;">Age</span>
                        </td>
                        <td style="padding:8px 0;text-align:right;border-bottom:1px solid #2a2a2a;">
                          <span style="font-size:16px;color:#ffffff;font-weight:600;">${escapeHtml(String(passengerAge))} Yrs</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:16px 0 8px;">
                          <span style="font-size:14px;color:#D4AF37;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Seat / Berth No.</span>
                        </td>
                        <td style="padding:16px 0 8px;text-align:right;">
                          <span style="font-size:20px;color:#D4AF37;font-weight:800;background:#1a1600;padding:6px 16px;border-radius:8px;border:1px solid #D4AF3750;">🪑 ${safeSeat}</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              ${bookingId ? `
              <div style="text-align:center;margin-top:24px;">
                <a href="${appUrl}/my-trips/${encodeURIComponent(bookingId)}" style="display:inline-block;background:linear-gradient(135deg,#D4AF37,#b8941e);color:#000000;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:700;">
                  View Booking &amp; Ticket →
                </a>
              </div>
              ` : ""}
            </td>
          </tr>

          <!-- FOOTER -->
          <tr>
            <td style="padding:32px 40px;text-align:center;border-top:1px solid #2a2a2a;">
              <p style="margin:0 0 8px;font-size:13px;color:#555;">Have a safe and wonderful journey!</p>
              <p style="margin:16px 0 0;font-size:11px;color:#444;">© ${new Date().getFullYear()} CONSOUL INDIA Travel. All rights reserved.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const result = await sendTransactionalEmail({
        to: email,
        subject,
        html,
    });

    console.log(`[Train Ticket Email] Sent to ${email} for passenger ${passengerName}`);
    return result;
}

export interface BookingStatusEmailParams {
    email: string;
    fullName: string;
    tripName: string;
    tripDestination?: string;
    tripDates?: string;
    amount: number;
    amountPaid: number;
    status: "admin_registered" | "rejected" | "pending";
    bookingId: string;
    note?: string;
}

export async function sendBookingStatusEmail(params: BookingStatusEmailParams) {
    const {
        email,
        fullName,
        tripName,
        tripDestination,
        tripDates,
        amount,
        amountPaid,
        status,
        bookingId,
        note,
    } = params;

    const appUrl = getAppUrl();
    const logoUrl = `${appUrl}/images/logo.png`;
    const bookingUrl = `${appUrl}/my-trips/${encodeURIComponent(bookingId)}`;
    const remainingAmount = Math.max(0, amount - amountPaid);

    const safeName = escapeHtml(fullName || "Traveler");
    const safeTrip = escapeHtml(tripName || "Your Trip");
    const safeDest = tripDestination ? escapeHtml(tripDestination) : "";
    const safeDates = tripDates ? escapeHtml(tripDates) : "";
    const safeBookingRef = escapeHtml(bookingId.slice(0, 8).toUpperCase());
    const safeNote = note ? escapeHtml(note) : "";

    let statusLabel = "Booking Update";
    let statusColor = "#d97706";
    let statusBg = "#fffbeb";
    let subject = `Booking Update – ${tripName} | CONSOUL INDIA Travel`;
    let leadCopy = `Here is an update regarding your booking for ${safeTrip}.`;
    let ctaLabel = "View My Booking →";

    if (status === "admin_registered") {
        statusLabel = "Spot Reserved • Payment Pending";
        statusColor = "#38bdf8";
        statusBg = "#f0f9ff";
        subject = `📋 Spot Reserved (Payment Pending) – ${tripName} | CONSOUL INDIA Travel`;
        leadCopy =
            remainingAmount > 0
                ? `Our team has reserved a spot for you on <strong style="color:#ffffff;">${safeTrip}</strong>. No online payment has been recorded yet — please pay <strong style="color:#D4AF37;">₹${remainingAmount.toLocaleString("en-IN")}</strong> (or contact us if paying via cash/UPI) to confirm your booking.`
                : `Our team has added your registration for <strong style="color:#ffffff;">${safeTrip}</strong>. Open your booking page to view trip details and upload your documents.`;
        ctaLabel = remainingAmount > 0 ? "Complete Payment →" : "View My Booking →";
    } else if (status === "rejected") {
        statusLabel = "Booking Cancelled / Rejected";
        statusColor = "#ef4444";
        statusBg = "#fef2f2";
        subject = `Booking Cancelled – ${tripName} | CONSOUL INDIA Travel`;
        leadCopy = `Your booking for <strong style="color:#ffffff;">${safeTrip}</strong> has been marked as cancelled/rejected by our team. If you believe this was a mistake or have questions about a refund, please reply to this email right away.`;
        ctaLabel = "View Booking Status →";
    } else {
        statusLabel = "Booking Pending Review";
        statusColor = "#eab308";
        statusBg = "#fefce8";
        subject = `Booking Pending Review – ${tripName} | CONSOUL INDIA Travel`;
        leadCopy = `Your booking for <strong style="color:#ffffff;">${safeTrip}</strong> is currently pending review. We'll email you again as soon as your status is updated.`;
    }

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0a0a0a;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a0a;padding:30px 0;">
    <tr>
      <td align="center">
        <table width="620" cellpadding="0" cellspacing="0" style="background-color:#111111;border-radius:16px;overflow:hidden;border:1px solid #2a2a2a;max-width:620px;width:100%;">
          <tr>
            <td style="background:linear-gradient(135deg,#1a1a1a 0%,#0a0a0a 100%);padding:32px 40px;text-align:center;border-bottom:1px solid #2a2a2a;">
              <img src="${logoUrl}" alt="CONSOUL INDIA Travel" width="60" height="60" style="border-radius:50%;object-fit:contain;background-color:#ffffff;padding:2px;border:2px solid rgba(255,255,255,0.3);margin:0 auto 12px auto;display:block;" />
              <h1 style="margin:0;font-size:24px;font-weight:700;color:#D4AF37;letter-spacing:2px;text-transform:uppercase;">CONSOUL INDIA Travel</h1>
              <p style="margin:4px 0 0;font-size:12px;color:#888;letter-spacing:1px;text-transform:uppercase;">Booking Status Update</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 40px 0;text-align:center;">
              <div style="display:inline-block;background-color:${statusBg};color:${statusColor};border:1px solid ${statusColor};border-radius:50px;padding:8px 24px;font-size:14px;font-weight:700;letter-spacing:0.5px;">
                ${statusLabel}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 40px 0;">
              <h2 style="margin:0 0 8px;font-size:22px;color:#ffffff;font-weight:600;">Hey ${safeName},</h2>
              <p style="margin:0;font-size:15px;color:#aaaaaa;line-height:1.6;">${leadCopy}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 40px 0;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:linear-gradient(135deg,#1a1600 0%,#1a1a1a 100%);border:1px solid #D4AF3740;border-radius:12px;overflow:hidden;">
                <tr>
                  <td style="padding:20px 24px;border-bottom:1px solid #2a2a2a;">
                    <p style="margin:0 0 4px;font-size:11px;color:#D4AF37;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Trip</p>
                    <p style="margin:0;font-size:18px;color:#ffffff;font-weight:700;">${safeTrip}</p>
                    ${safeDest ? `<p style="margin:4px 0 0;font-size:13px;color:#888;">📍 ${safeDest}</p>` : ""}
                    ${safeDates ? `<p style="margin:4px 0 0;font-size:13px;color:#888;">📅 ${safeDates}</p>` : ""}
                  </td>
                </tr>
                <tr>
                  <td style="padding:16px 24px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding:6px 0;"><span style="font-size:13px;color:#888;">Booking ID</span></td>
                        <td style="padding:6px 0;text-align:right;"><span style="font-size:13px;color:#ffffff;font-family:monospace;">#${safeBookingRef}</span></td>
                      </tr>
                      <tr>
                        <td style="padding:6px 0;"><span style="font-size:13px;color:#888;">Total Amount</span></td>
                        <td style="padding:6px 0;text-align:right;"><span style="font-size:13px;color:#ffffff;font-weight:600;">₹${amount.toLocaleString("en-IN")}</span></td>
                      </tr>
                      <tr>
                        <td style="padding:6px 0;"><span style="font-size:13px;color:#888;">Amount Paid</span></td>
                        <td style="padding:6px 0;text-align:right;"><span style="font-size:13px;color:#D4AF37;font-weight:700;">₹${amountPaid.toLocaleString("en-IN")}</span></td>
                      </tr>
                      ${status !== "rejected" && remainingAmount > 0 ? `
                      <tr>
                        <td style="padding:6px 0;"><span style="font-size:13px;color:#888;">Balance Due</span></td>
                        <td style="padding:6px 0;text-align:right;"><span style="font-size:13px;color:#f87171;font-weight:700;">₹${remainingAmount.toLocaleString("en-IN")}</span></td>
                      </tr>
                      ` : ""}
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          ${safeNote ? `
          <tr>
            <td style="padding:18px 40px 0;">
              <div style="background-color:#18181b;border:1px solid #27272a;border-left:3px solid ${statusColor};border-radius:8px;padding:12px 16px;">
                <p style="margin:0;font-size:12px;color:#a1a1aa;text-transform:uppercase;letter-spacing:0.5px;font-weight:600;">Note from Team</p>
                <p style="margin:6px 0 0;font-size:13px;color:#e4e4e7;line-height:1.5;">${safeNote}</p>
              </div>
            </td>
          </tr>
          ` : ""}
          <tr>
            <td style="padding:26px 40px 0;text-align:center;">
              <a href="${bookingUrl}" style="display:inline-block;background:linear-gradient(135deg,#D4AF37,#b8941e);color:#000000;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:700;letter-spacing:0.5px;">
                ${ctaLabel}
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 40px;text-align:center;border-top:1px solid #2a2a2a;margin-top:28px;">
              <p style="margin:0 0 8px;font-size:13px;color:#555;">Need help? Reply directly or contact us at</p>
              <a href="mailto:contact@consoulindia.social" style="color:#D4AF37;font-size:13px;text-decoration:none;">contact@consoulindia.social</a>
              <p style="margin:16px 0 0;font-size:11px;color:#444;">© ${new Date().getFullYear()} CONSOUL INDIA Travel. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const result = await sendTransactionalEmail({
        to: email,
        subject,
        html,
    });

    console.log(`[Booking Status Email] ${status} email sent to ${email} for booking ${bookingId}`);
    return result;
}

export async function sendDeclarationStatusEmail(params: {
    email: string;
    fullName: string;
    tripName: string;
    bookingId: string;
    status: "verified" | "rejected";
    adminNote?: string;
}) {
    const { email, fullName, tripName, bookingId, status, adminNote } = params;
    const appUrl = getAppUrl();
    const logoUrl = `${appUrl}/images/logo.png`;
    const bookingUrl = `${appUrl}/my-trips/${encodeURIComponent(bookingId)}`;

    const safeName = escapeHtml(fullName || "Traveler");
    const safeTrip = escapeHtml(tripName || "Your Trip");
    const safeNote = adminNote ? escapeHtml(adminNote) : "";
    const isVerified = status === "verified";

    const subject = isVerified
        ? `✅ Declaration Verified – ${tripName} | CONSOUL INDIA Travel`
        : `⚠️ Action Required: Re-upload Declaration – ${tripName} | CONSOUL INDIA Travel`;

    const badgeColor = isVerified ? "#16a34a" : "#ef4444";
    const badgeBg = isVerified ? "#f0fdf4" : "#fef2f2";
    const badgeText = isVerified ? "Declaration Verified ✓" : "Re-upload Requested";

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0a0a0a;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a0a;padding:30px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color:#111111;border-radius:16px;overflow:hidden;border:1px solid #2a2a2a;max-width:600px;width:100%;">
          <tr>
            <td style="background:linear-gradient(135deg,#1a1a1a 0%,#0a0a0a 100%);padding:28px 36px;text-align:center;border-bottom:1px solid #2a2a2a;">
              <img src="${logoUrl}" alt="CONSOUL INDIA Travel" width="56" height="56" style="border-radius:50%;object-fit:contain;background-color:#ffffff;padding:2px;margin:0 auto 10px auto;display:block;" />
              <h1 style="margin:0;font-size:22px;font-weight:700;color:#D4AF37;letter-spacing:2px;text-transform:uppercase;">CONSOUL INDIA Travel</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 36px 0;text-align:center;">
              <div style="display:inline-block;background-color:${badgeBg};color:${badgeColor};border:1px solid ${badgeColor};border-radius:50px;padding:7px 22px;font-size:13px;font-weight:700;">
                ${badgeText}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:22px 36px 0;">
              <h2 style="margin:0 0 8px;font-size:20px;color:#ffffff;font-weight:600;">Hey ${safeName},</h2>
              <p style="margin:0;font-size:15px;color:#aaaaaa;line-height:1.6;">
                ${isVerified
                    ? `Your signed declaration for <strong style="color:#ffffff;">${safeTrip}</strong> has been verified by our team. You're all set on documentation!`
                    : `We reviewed your signed declaration for <strong style="color:#ffffff;">${safeTrip}</strong> and need a clearer or updated copy uploaded before departure.`}
              </p>
              ${!isVerified && safeNote ? `
              <div style="margin-top:16px;background-color:#18181b;border:1px solid #27272a;border-left:3px solid #ef4444;border-radius:8px;padding:12px 16px;">
                <p style="margin:0;font-size:12px;color:#f87171;font-weight:600;">Reason / Instructions</p>
                <p style="margin:6px 0 0;font-size:13px;color:#e4e4e7;line-height:1.5;">${safeNote}</p>
              </div>
              ` : ""}
            </td>
          </tr>
          <tr>
            <td style="padding:26px 36px 0;text-align:center;">
              <a href="${bookingUrl}" style="display:inline-block;background:linear-gradient(135deg,#D4AF37,#b8941e);color:#000000;text-decoration:none;padding:13px 28px;border-radius:8px;font-size:14px;font-weight:700;">
                ${isVerified ? "View My Booking →" : "Re-upload Declaration →"}
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 36px;text-align:center;border-top:1px solid #2a2a2a;margin-top:24px;">
              <a href="mailto:contact@consoulindia.social" style="color:#D4AF37;font-size:13px;text-decoration:none;">contact@consoulindia.social</a>
              <p style="margin:12px 0 0;font-size:11px;color:#444;">© ${new Date().getFullYear()} CONSOUL INDIA Travel. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const result = await sendTransactionalEmail({
        to: email,
        subject,
        html,
    });

    console.log(`[Declaration Email] ${status} sent to ${email} for booking ${bookingId}`);
    return result;
}

export async function sendWelcomeEmail(params: { email: string; name: string }) {
    const appUrl = getAppUrl();
    const logoUrl = `${appUrl}/images/logo.png`;
    const safeName = escapeHtml(params.name || "Traveler");
    const subject = "Welcome to CONSOUL INDIA Travel!";

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0a0a0a;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a0a;padding:30px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color:#111111;border-radius:16px;overflow:hidden;border:1px solid #2a2a2a;max-width:600px;width:100%;">
          <tr>
            <td style="background:linear-gradient(135deg,#1a1a1a 0%,#0a0a0a 100%);padding:32px 40px;text-align:center;border-bottom:1px solid #2a2a2a;">
              <img src="${logoUrl}" alt="CONSOUL INDIA Travel" width="60" height="60" style="border-radius:50%;object-fit:contain;background-color:#ffffff;padding:2px;margin:0 auto 12px auto;display:block;" />
              <h1 style="margin:0;font-size:24px;font-weight:700;color:#D4AF37;letter-spacing:2px;text-transform:uppercase;">CONSOUL INDIA Travel</h1>
              <p style="margin:4px 0 0;font-size:12px;color:#888;letter-spacing:1px;text-transform:uppercase;">Welcome Aboard</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 40px 0;">
              <h2 style="margin:0 0 10px;font-size:22px;color:#ffffff;font-weight:600;">Hey ${safeName}! 👋</h2>
              <p style="margin:0;font-size:15px;color:#aaaaaa;line-height:1.6;">
                Your CONSOUL INDIA Travel account is ready. Explore upcoming curated group trips, manage your bookings, upload travel documents, and track seat updates anytime from <strong style="color:#ffffff;">My Trips</strong>.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 40px 0;text-align:center;">
              <a href="${appUrl}/upcoming-trips" style="display:inline-block;background:linear-gradient(135deg,#D4AF37,#b8941e);color:#000000;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:700;letter-spacing:0.5px;">
                Explore Upcoming Trips →
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 40px;text-align:center;border-top:1px solid #2a2a2a;margin-top:28px;">
              <p style="margin:0 0 8px;font-size:13px;color:#555;">Questions? Reach us anytime at</p>
              <a href="mailto:contact@consoulindia.social" style="color:#D4AF37;font-size:13px;text-decoration:none;">contact@consoulindia.social</a>
              <p style="margin:16px 0 0;font-size:11px;color:#444;">© ${new Date().getFullYear()} CONSOUL INDIA Travel. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    const result = await sendTransactionalEmail({
        to: params.email,
        subject,
        html,
    });

    console.log(`[Welcome Email] Sent to ${params.email}`);
    return result;
}

export interface TripSuggestionEmailParams {
    destination: string;
    name: string;
    email: string;
    phone?: string;
    suggestion: string;
    suggestionId: string;
}

export async function sendTripSuggestionEmail(
    params: TripSuggestionEmailParams
): Promise<{ sent: boolean; reason?: string }> {
    const hasCloudflare =
        Boolean(cleanEnv(process.env.CLOUDFLARE_ACCOUNT_ID)) &&
        Boolean(cleanEnv(process.env.CLOUDFLARE_EMAIL_API_TOKEN));
    const hasSmtp = Boolean(getSmtpTransporter());

    if (!hasCloudflare && !hasSmtp) {
        console.warn("[Trip Suggestion Email] No Cloudflare or SMTP credentials configured; skipping send.");
        return { sent: false, reason: "Email credentials not configured" };
    }

    // Verified destination inbox ensures delivery works cleanly even on Cloudflare Workers Free tier
    const recipient =
        cleanEnv(process.env.CONTACT_TEAM_EMAIL) ||
        cleanEnv(process.env.NEXT_EMAIL_ADD) ||
        DEFAULT_VERIFIED_INBOX;

    const { destination, name, email, phone, suggestion, suggestionId } = params;
    const safeDest = escapeHtml(destination);
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safePhone = phone ? escapeHtml(phone) : "Not provided";
    const safeSuggestion = escapeHtml(suggestion).replace(/\n/g, "<br/>");

    const subject = `New Trip Request for ${destination} — ${name} | CONSOUL INDIA`;
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0a0a0a;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a0a;padding:30px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color:#111111;border-radius:16px;overflow:hidden;border:1px solid #2a2a2a;max-width:600px;width:100%;">
          <tr>
            <td style="background:linear-gradient(135deg,#1a1a1a 0%,#0a0a0a 100%);padding:28px 36px;text-align:center;border-bottom:1px solid #2a2a2a;">
              <p style="margin:0 0 6px;font-size:11px;color:#f97316;letter-spacing:2px;text-transform:uppercase;font-weight:700;">Explore India · Trip Request</p>
              <h1 style="margin:0;font-size:22px;font-weight:700;color:#ffffff;">Someone Wants a Trip to ${safeDest}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 36px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#18181b;border:1px solid #27272a;border-radius:12px;">
                <tr>
                  <td style="padding:16px 20px;border-bottom:1px solid #27272a;">
                    <p style="margin:0 0 4px;font-size:11px;color:#a1a1aa;text-transform:uppercase;letter-spacing:1px;">Requested Location</p>
                    <p style="margin:0;font-size:18px;color:#f97316;font-weight:700;">${safeDest}</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:16px 20px;border-bottom:1px solid #27272a;">
                    <p style="margin:0 0 6px;font-size:13px;color:#e4e4e7;"><strong>Traveler Name:</strong> ${safeName}</p>
                    <p style="margin:0 0 6px;font-size:13px;color:#e4e4e7;"><strong>Email:</strong> <a href="mailto:${safeEmail}" style="color:#f97316;text-decoration:none;">${safeEmail}</a></p>
                    <p style="margin:0;font-size:13px;color:#e4e4e7;"><strong>Phone / WhatsApp:</strong> ${safePhone}</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:16px 20px;">
                    <p style="margin:0 0 6px;font-size:11px;color:#a1a1aa;text-transform:uppercase;letter-spacing:1px;">Trip Suggestion / Details</p>
                    <p style="margin:0;font-size:14px;color:#ffffff;line-height:1.6;">${safeSuggestion}</p>
                  </td>
                </tr>
              </table>
              <p style="margin:18px 0 0;font-size:12px;color:#71717a;">Suggestion ID: #${escapeHtml(suggestionId)} &middot; Reply directly to this email to contact ${safeName}.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    await sendTransactionalEmail({
        to: recipient,
        replyTo: email,
        subject,
        html,
    });

    console.log(`[Trip Suggestion Email] Sent to ${recipient} for ${destination} from ${email}`);
    return { sent: true };
}

export async function sendPasswordResetEmail(params: {
    email: string;
    resetCode: string;
}) {
    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eaeaec; border-radius: 10px;">
            <h2 style="color: #FFD700; text-align: center; background-color: #000; padding: 15px; border-radius: 5px;">Password Reset Request</h2>
            <p style="color: #333; font-size: 16px;">Hello,</p>
            <p style="color: #333; font-size: 16px;">We received a request to reset your password. Here is your 6-digit reset code:</p>
            <div style="background-color: #f4f4f5; padding: 15px; border-radius: 8px; text-align: center; margin: 20px 0;">
                <span style="font-size: 24px; font-weight: bold; letter-spacing: 5px; color: #0a0a0a;">${escapeHtml(params.resetCode)}</span>
            </div>
            <p style="color: #333; font-size: 14px;">This code will expire in 15 minutes.</p>
            <p style="color: #71717a; font-size: 12px; margin-top: 30px; text-align: center;">Need help? Reply to contact@consoulindia.social. If you didn't request this, you can safely ignore this email.</p>
        </div>
    `;

    await sendTransactionalEmail({
        to: params.email,
        subject: "CONSOUL - Password Reset Code",
        html,
    });
}
