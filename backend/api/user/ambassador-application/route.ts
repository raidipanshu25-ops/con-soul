import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/backend/lib/auth";
import { AmbassadorApplication, AmbassadorApplicationStatus } from "@/types/Ambassador";
import { findUserByEmail, normalizeEmail } from "@/backend/lib/user-lookup";
import { isSafeHttpsUrl } from "@/backend/lib/auth-guards";

const ambassadorApplicationSchema = z.object({
    fullName: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(10).max(25),
    collegeName: z.string().trim().min(2).max(200),
    degree: z.string().trim().min(1).max(100),
    branch: z.string().trim().min(1).max(100),
    graduationYear: z.union([z.string().trim().min(4).max(10), z.number().int().min(2000).max(2040)]),
    studentIdUrl: z.string().trim().refine((u) => isSafeHttpsUrl(u), "Student ID URL must use https://"),
    socialProfileUrl: z.string().trim().refine((u) => isSafeHttpsUrl(u), "Social profile URL must use https://"),
    campusInfluence: z.string().trim().min(1).max(1000),
    preferredPromoCode: z.string().trim().min(2).max(20),
});

// GET /api/user/ambassador-application - Get current user's ambassador application status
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
        const isAmbassador = userData.role === "ambassador";

        const applicationsRef = db.collection("ambassadorApplications");
        const appSnapshot = await applicationsRef.where("userId", "==", userDoc.id).limit(1).get();

        if (appSnapshot.empty) {
            return NextResponse.json({
                status: "not_applied" as AmbassadorApplicationStatus,
            });
        }

        const appDoc = appSnapshot.docs[0];
        const appData = appDoc.data() as AmbassadorApplication;
        const status: AmbassadorApplicationStatus = isAmbassador ? "approved" : appData.status;

        return NextResponse.json({
            status,
            application: {
                ...appData,
                id: appDoc.id,
            },
        });
    } catch (error) {
        console.error("Error fetching ambassador application:", error);
        return NextResponse.json(
            { error: "Failed to fetch ambassador application" },
            { status: 500 }
        );
    }
}

// POST /api/user/ambassador-application - Submit a new ambassador application
export async function POST(request: NextRequest) {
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

        const applicationsRef = db.collection("ambassadorApplications");
        const existingSnapshot = await applicationsRef.where("userId", "==", userDoc.id).limit(1).get();

        if (!existingSnapshot.empty) {
            return NextResponse.json(
                { error: "You have already submitted an ambassador application" },
                { status: 409 }
            );
        }

        const body = await request.json();
        const parsed = ambassadorApplicationSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: "Invalid application fields", details: parsed.error.flatten().fieldErrors },
                { status: 400 }
            );
        }

        const {
            fullName,
            phone,
            collegeName,
            degree,
            branch,
            graduationYear,
            studentIdUrl,
            socialProfileUrl,
            campusInfluence,
            preferredPromoCode,
        } = parsed.data;

        const application: AmbassadorApplication = {
            userId: userDoc.id,
            email: normalizeEmail(session.user.email),
            fullName,
            phone,
            collegeName,
            degree,
            branch,
            graduationYear: String(graduationYear),
            studentIdUrl,
            socialProfileUrl,
            campusInfluence,
            preferredPromoCode,
            status: "pending",
            appliedAt: new Date().toISOString(),
        };

        const docRef = await applicationsRef.add(application);

        await userDoc.ref.update({
            ambassadorStatus: "pending",
            updatedAt: new Date().toISOString(),
        });

        return NextResponse.json({
            message: "Ambassador application submitted successfully",
            application: {
                ...application,
                id: docRef.id,
            },
        });
    } catch (error) {
        console.error("Error submitting ambassador application:", error);
        return NextResponse.json(
            { error: "Failed to submit ambassador application" },
            { status: 500 }
        );
    }
}
