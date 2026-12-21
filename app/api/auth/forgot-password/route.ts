import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { findUserByEmail, normalizeEmail } from "@/lib/user-lookup";
import { sendPasswordResetEmail } from "@/lib/email";

// POST /api/auth/forgot-password — Send reset code to user
export async function POST(request: NextRequest) {
    try {
        const { email } = await request.json();

        if (!email) {
            return NextResponse.json(
                { error: "Email is required" },
                { status: 400 }
            );
        }

        const normalizedEmail = normalizeEmail(email);

        // Check if user exists
        const userDoc = await findUserByEmail(normalizedEmail);

        if (!userDoc) {
            // Return success even if user not found (security best practice - don't reveal if email exists)
            return NextResponse.json({
                message: "If this email is registered, a reset code has been generated.",
            });
        }

        const recipientEmail = userDoc.data()?.email || normalizedEmail;

        // Generate a 6-digit reset code
        const resetCode = crypto.randomInt(100000, 999999).toString();
        const resetCodeExpiry = new Date(Date.now() + 15 * 60 * 1000).toISOString(); // 15 minutes

        // Store reset code in Firestore
        await userDoc.ref.update({
            resetCode,
            resetCodeExpiry,
        });

        // Send email via unified mailer (Cloudflare Email Sending -> SMTP fallback)
        await sendPasswordResetEmail({
            email: recipientEmail,
            resetCode,
        });

        console.log(`[Password Reset] Code for ${email} sent.`);

        return NextResponse.json({
            message: "If this email is registered, a reset code has been generated.",
            // Remove this in production — only for development/testing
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
        const { email, code, newPassword } = await request.json();

        if (!email || !code || !newPassword) {
            return NextResponse.json(
                { error: "Email, code, and new password are required" },
                { status: 400 }
            );
        }

        if (newPassword.length < 6) {
            return NextResponse.json(
                { error: "Password must be at least 6 characters" },
                { status: 400 }
            );
        }

        // Find user
        const userDoc = await findUserByEmail(email);

        if (!userDoc) {
            return NextResponse.json(
                { error: "Invalid or expired reset code" },
                { status: 400 }
            );
        }

        const userData = userDoc.data();

        // Validate reset code
        if (!userData.resetCode || userData.resetCode !== code) {
            return NextResponse.json(
                { error: "Invalid reset code" },
                { status: 400 }
            );
        }

        // Check if code has expired
        if (!userData.resetCodeExpiry || new Date(userData.resetCodeExpiry) < new Date()) {
            return NextResponse.json(
                { error: "Reset code has expired. Please request a new one." },
                { status: 400 }
            );
        }

        // Hash new password and update
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        await userDoc.ref.update({
            password: hashedPassword,
            resetCode: null,
            resetCodeExpiry: null,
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
