import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { z } from "zod";
import { findUserByEmail, normalizeEmail } from "@/backend/lib/user-lookup";
import { sendPasswordResetEmail } from "@/backend/lib/email";

const MAX_RESET_ATTEMPTS = 5;

const requestResetSchema = z.object({
    email: z.string().trim().email("Valid email is required").max(254),
});

const verifyResetSchema = z.object({
    email: z.string().trim().email("Valid email is required").max(254),
    code: z.string().trim().regex(/^\d{6}$/, "Invalid or expired reset code"),
    newPassword: z.string().min(6, "Password must be at least 6 characters").max(128),
});

function hashResetCode(code: string): string {
    return crypto.createHash("sha256").update(code).digest("hex");
}

function codesMatch(storedHash: string, candidateCode: string): boolean {
    const a = Buffer.from(storedHash, "utf8");
    const b = Buffer.from(hashResetCode(candidateCode), "utf8");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
}

// POST /api/auth/forgot-password — Send reset code to user
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const parsed = requestResetSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Valid email is required" },
                { status: 400 }
            );
        }

        const normalizedEmail = normalizeEmail(parsed.data.email);

        // Check if user exists
        const userDoc = await findUserByEmail(normalizedEmail);

        if (!userDoc) {
            return NextResponse.json({
                message: "If this email is registered, a reset code has been generated.",
            });
        }

        const recipientEmail = userDoc.data()?.email || normalizedEmail;

        // Generate a 6-digit reset code (upper bound exclusive -> 100000..999999)
        const resetCode = crypto.randomInt(100000, 1000000).toString();
        const resetCodeExpiry = new Date(Date.now() + 15 * 60 * 1000).toISOString();

        // Store only the SHA-256 hash in Firestore and reset attempt counter
        await userDoc.ref.update({
            resetCode: hashResetCode(resetCode),
            resetCodeExpiry,
            resetCodeAttempts: 0,
        });

        await sendPasswordResetEmail({
            email: recipientEmail,
            resetCode,
        });

        return NextResponse.json({
            message: "If this email is registered, a reset code has been generated.",
            ...(process.env.NODE_ENV === "development" && { devCode: resetCode }),
        });
    } catch (error) {
        console.error("Forgot password error:", error);
        return NextResponse.json(
            { error: "Something went wrong. Please try again." },
            { status: 500 }
        );
    }
}

// PUT /api/auth/forgot-password — Verify code and reset password
export async function PUT(request: NextRequest) {
    try {
        const body = await request.json();
        const parsed = verifyResetSchema.safeParse(body);

        if (!parsed.success) {
            const firstErr = Object.values(parsed.error.flatten().fieldErrors).flat()[0];
            return NextResponse.json(
                { error: firstErr || "Invalid or expired reset code" },
                { status: 400 }
            );
        }

        const { email, code, newPassword } = parsed.data;
        const userDoc = await findUserByEmail(email);

        if (!userDoc) {
            return NextResponse.json(
                { error: "Invalid or expired reset code" },
                { status: 400 }
            );
        }

        const userData = userDoc.data() || {};
        const storedCode = typeof userData.resetCode === "string" ? userData.resetCode : "";
        const attempts = Number(userData.resetCodeAttempts) || 0;

        if (!storedCode || !userData.resetCodeExpiry || new Date(userData.resetCodeExpiry) < new Date() || attempts >= MAX_RESET_ATTEMPTS) {
            await userDoc.ref.update({
                resetCode: null,
                resetCodeExpiry: null,
                resetCodeAttempts: 0,
            }).catch(() => undefined);
            return NextResponse.json(
                { error: "Invalid or expired reset code" },
                { status: 400 }
            );
        }

        if (!codesMatch(storedCode, code)) {
            const nextAttempts = attempts + 1;
            await userDoc.ref.update(
                nextAttempts >= MAX_RESET_ATTEMPTS
                    ? { resetCode: null, resetCodeExpiry: null, resetCodeAttempts: 0 }
                    : { resetCodeAttempts: nextAttempts }
            ).catch(() => undefined);
            return NextResponse.json(
                { error: "Invalid or expired reset code" },
                { status: 400 }
            );
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        await userDoc.ref.update({
            password: hashedPassword,
            resetCode: null,
            resetCodeExpiry: null,
            resetCodeAttempts: 0,
            updatedAt: new Date().toISOString(),
        });

        return NextResponse.json({
            message: "Password has been reset successfully",
        });
    } catch (error) {
        console.error("Password reset error:", error);
        return NextResponse.json(
            { error: "Something went wrong. Please try again." },
            { status: 500 }
        );
    }
}
