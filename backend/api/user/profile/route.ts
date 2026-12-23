import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/backend/lib/auth";
import { findUserByEmail } from "@/backend/lib/user-lookup";
import { isSafeHttpsUrl } from "@/backend/lib/auth-guards";

const updateUserProfileSchema = z.object({
    name: z.string().trim().min(1).max(120).optional(),
    number: z.string().trim().max(25).optional(),
    image: z
        .string()
        .trim()
        .max(1000)
        .refine((val) => val === "" || isSafeHttpsUrl(val), {
            message: "Image URL must use https://",
        })
        .optional(),
});

// GET /api/user/profile - Get user profile
export async function GET() {
    try {
        const session = await getServerSession(authOptions);

        if (!session || !session.user?.email) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }

        const userDoc = await findUserByEmail(session.user.email);

        if (!userDoc) {
            return NextResponse.json(
                { error: "User not found" },
                { status: 404 }
            );
        }

        const userData = userDoc.data() || {};

        // Return safe user data (exclude password/reset secrets)
        const profile = {
            id: userDoc.id,
            name: userData.name || "",
            email: userData.email || "",
            number: userData.number || "",
            image: userData.image || "",
            role: userData.role || "customer",
            createdAt: userData.createdAt || null,
        };

        return NextResponse.json(profile);
    } catch (error) {
        console.error("Error fetching profile:", error);
        return NextResponse.json(
            { error: "Failed to fetch profile" },
            { status: 500 }
        );
    }
}

// PUT /api/user/profile - Update user profile
export async function PUT(request: NextRequest) {
    try {
        const session = await getServerSession(authOptions);

        if (!session || !session.user?.email) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }

        const body = await request.json();
        const parsed = updateUserProfileSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: "Invalid profile fields", details: parsed.error.flatten().fieldErrors },
                { status: 400 }
            );
        }

        const userDoc = await findUserByEmail(session.user.email);

        if (!userDoc) {
            return NextResponse.json(
                { error: "User not found" },
                { status: 404 }
            );
        }

        const { name, number, image } = parsed.data;
        const updates: Record<string, string> = {
            updatedAt: new Date().toISOString(),
        };
        if (name !== undefined) updates.name = name;
        if (number !== undefined) updates.number = number;
        if (image !== undefined) updates.image = image;

        await userDoc.ref.update(updates);

        return NextResponse.json({
            message: "Profile updated successfully",
            updates,
        });
    } catch (error) {
        console.error("Error updating profile:", error);
        return NextResponse.json(
            { error: "Failed to update profile" },
            { status: 500 }
        );
    }
}
