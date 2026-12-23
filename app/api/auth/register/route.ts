import { NextResponse } from "next/server";
import { db } from "@/config/firebase";
import bcrypt from "bcryptjs";
import { findUserByEmail, normalizeEmail } from "@/lib/user-lookup";
import { sendWelcomeEmail } from "@/lib/email";

export async function POST(req: Request) {
    try {
        const { name, email, password, number } = await req.json();

        if (!name || !email || !password) {
            return NextResponse.json(
                { error: "Missing required fields" },
                { status: 400 }
            );
        }

        const normalizedEmail = normalizeEmail(email);
        const existingDoc = await findUserByEmail(normalizedEmail);

        if (existingDoc) {
            return NextResponse.json(
                { error: "User already exists" },
                { status: 409 }
            );
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create user
        const newUser = {
            name: String(name).trim(),
            email: normalizedEmail,
            password: hashedPassword,
            number,
            createdAt: new Date().toISOString(),
            role: "user", // Default role
        };

        const docRef = await db.collection("users").add(newUser);

        // Send welcome email — awaited so Vercel lambda finishes before response returns
        const mailNow = new Date().toISOString();
        let emailSent = false;
        try {
            const mailRes = await sendWelcomeEmail({
                email: normalizedEmail,
                name: newUser.name,
            });
            emailSent = true;
            await docRef
                .update({
                    welcomeEmailSentAt: mailNow,
                    welcomeEmailProvider: mailRes.provider,
                    welcomeEmailError: null,
                })
                .catch(() => undefined);
        } catch (mailErr) {
            const errMsg = mailErr instanceof Error ? mailErr.message : "Failed to send welcome email";
            console.error(`[Welcome Email] Failed for ${normalizedEmail}:`, mailErr);
            await docRef
                .update({
                    welcomeEmailAttemptAt: mailNow,
                    welcomeEmailError: errMsg,
                })
                .catch(() => undefined);
        }

        return NextResponse.json(
            { message: "User created successfully", userId: docRef.id, emailSent },
            { status: 201 }
        );
    } catch (error) {
        console.error("Registration error:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}
