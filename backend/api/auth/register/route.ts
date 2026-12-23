import { NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { findUserByEmail, normalizeEmail } from "@/backend/lib/user-lookup";
import { sendWelcomeEmail } from "@/backend/lib/email";

const registerSchema = z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
    email: z.string().trim().email("Invalid email address").max(254),
    password: z.string().min(6, "Password must be at least 6 characters").max(128),
    number: z.string().trim().max(25).optional(),
});

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const parsed = registerSchema.safeParse(body);

        if (!parsed.success) {
            const firstErr = Object.values(parsed.error.flatten().fieldErrors).flat()[0];
            return NextResponse.json(
                { error: firstErr || "Invalid registration fields" },
                { status: 400 }
            );
        }

        const { name, email, password, number } = parsed.data;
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
            name,
            email: normalizedEmail,
            password: hashedPassword,
            ...(number !== undefined && { number }),
            createdAt: new Date().toISOString(),
            role: "customer",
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
