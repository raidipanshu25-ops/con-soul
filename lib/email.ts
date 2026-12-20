import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.NEXT_EMAIL_ADD,
        pass: process.env.NEXT_EMAIL_SMTP,
    },
});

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

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://consoulindia.social";
    const logoUrl = `${appUrl}/images/logo.png`;

    const isFullyConfirmed = status === "confirmed";
    const remainingAmount = amount - amountPaid;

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
  <title>${subject}</title>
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
              <h2 style="margin:0 0 8px;font-size:22px;color:#ffffff;font-weight:600;">Hey ${fullName}! 👋</h2>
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
                    <p style="margin:0;font-size:18px;color:#ffffff;font-weight:700;">${tripName}</p>
                    ${tripDestination ? `<p style="margin:4px 0 0;font-size:13px;color:#888;">📍 ${tripDestination}</p>` : ""}
                    ${tripDates ? `<p style="margin:4px 0 0;font-size:13px;color:#888;">📅 ${tripDates}</p>` : ""}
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
                          <span style="font-size:13px;color:#ffffff;font-family:monospace;">#${bookingId.slice(0, 8).toUpperCase()}</span>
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
                      ${seatNumber ? `
                      <tr>
                        <td style="padding:6px 0;">
                          <span style="font-size:13px;color:#888;">Seat Number</span>
                        </td>
                        <td style="padding:6px 0;text-align:right;">
                          <span style="font-size:15px;color:#D4AF37;font-weight:800;background:#1a1600;padding:2px 12px;border-radius:6px;border:1px solid #D4AF3750;">🪑 ${seatNumber}</span>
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
              <a href="${appUrl}/my-trips" style="display:inline-block;background:linear-gradient(135deg,#D4AF37,#b8941e);color:#000000;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:15px;font-weight:700;letter-spacing:0.5px;">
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
              <a href="mailto:con.sol.082025@gmail.com" style="color:#D4AF37;font-size:13px;text-decoration:none;">info@consoul.in</a>
              <p style="margin:16px 0 0;font-size:11px;color:#444;">© ${new Date().getFullYear()} CONSOUL INDIA Travel. All rights reserved.</p>
              <p style="margin:4px 0 0;font-size:11px;color:#333;">This is an automated email. Please do not reply directly.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    await transporter.sendMail({
        from: `"CONSOUL INDIA Travel" <${process.env.NEXT_EMAIL_ADD}>`,
        to: email,
        subject,
        html,
    });

    console.log(`[Booking Email] ${status} email sent to ${email} for booking ${bookingId}`);
}

export interface TrainTicketEmailParams {
    email: string;
    tripName: string;
    tripDestination: string;
    passengerName: string;
    passengerAge: number;
    seatNumber: string;
}

export async function sendTrainTicketEmail(params: TrainTicketEmailParams) {
    const {
        email,
        tripName,
        tripDestination,
        passengerName,
        passengerAge,
        seatNumber,
    } = params;

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://consoulindia.social";
    const logoUrl = `${appUrl}/images/logo.png`;

    const subject = `🎫 Train Ticket Allotted – ${tripName} | CONSOUL INDIA Travel`;

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${subject}</title>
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
              <h2 style="margin:0 0 8px;font-size:20px;color:#ffffff;font-weight:600;">${tripName}</h2>
              <p style="margin:0;font-size:15px;color:#aaaaaa;letter-spacing:1px;text-transform:uppercase;">📍 ${tripDestination}</p>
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
                          <span style="font-size:16px;color:#ffffff;font-weight:600;">${passengerName}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:8px 0;border-bottom:1px solid #2a2a2a;">
                          <span style="font-size:14px;color:#888;text-transform:uppercase;letter-spacing:1px;">Age</span>
                        </td>
                        <td style="padding:8px 0;text-align:right;border-bottom:1px solid #2a2a2a;">
                          <span style="font-size:16px;color:#ffffff;font-weight:600;">${passengerAge} Yrs</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:16px 0 8px;">
                          <span style="font-size:14px;color:#D4AF37;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Seat / Berth No.</span>
                        </td>
                        <td style="padding:16px 0 8px;text-align:right;">
                          <span style="font-size:20px;color:#D4AF37;font-weight:800;background:#1a1600;padding:6px 16px;border-radius:8px;border:1px solid #D4AF3750;">🪑 ${seatNumber}</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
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

    await transporter.sendMail({
        from: `"CONSOUL INDIA Travel" <${process.env.NEXT_EMAIL_ADD}>`,
        to: email,
        subject,
        html,
    });

    console.log(`[Train Ticket Email] Sent to ${email} for passenger ${passengerName}`);
}

export interface TripSuggestionEmailParams {
    destination: string;
    name: string;
    email: string;
    phone?: string;
    suggestion: string;
    suggestionId: string;
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export async function sendTripSuggestionEmail(
    params: TripSuggestionEmailParams
): Promise<{ sent: boolean; reason?: string }> {
    const recipient = process.env.NEXT_EMAIL_ADD || "con.sol.082025@gmail.com";
    if (!process.env.NEXT_EMAIL_ADD || !process.env.NEXT_EMAIL_SMTP) {
        console.warn("[Trip Suggestion Email] NEXT_EMAIL_ADD or NEXT_EMAIL_SMTP missing; skipping SMTP send.");
        return { sent: false, reason: "SMTP credentials not configured" };
    }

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
  <title>${subject}</title>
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

    await transporter.sendMail({
        from: `"CONSOUL INDIA Travel" <${process.env.NEXT_EMAIL_ADD}>`,
        to: recipient,
        replyTo: email,
        subject,
        html,
    });

    console.log(`[Trip Suggestion Email] Sent to ${recipient} for ${destination} from ${email}`);
    return { sent: true };
}
