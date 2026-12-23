import { NextRequest, NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { z } from "zod";
import { isSafeHttpsUrl, requireAdmin } from "@/backend/lib/auth-guards";

const safeOptionalHttpsUrl = z
  .string()
  .trim()
  .refine((v) => v === "" || isSafeHttpsUrl(v), {
    message: "URL must use https://",
  })
  .optional();

const profileSchema = z.object({
  name: z.string().min(1, "Name is required").max(120),
  bio: z.string().max(1000).optional(),
  photo: safeOptionalHttpsUrl,
  phoneNumbers: z.array(z.string().max(30)).max(10).optional().default([]),
  email: z.string().email("Invalid email format").max(200),
  address: z.string().max(500).optional(),
  whatsapp: z.string().max(30).optional(),
  experience: z.string().max(100).optional(),
  workingHours: z.string().max(200).optional(),
  description: z.string().max(2000).optional(),
  bankName: z.string().max(200).optional(),
  accountNo: z.string().max(60).optional(),
  ifscCode: z.string().max(30).optional(),
  upiId: z.string().max(120).optional(),
  upiQrCode: safeOptionalHttpsUrl,
});

const PROFILE_DOC_ID = "main";

export async function GET() {
  try {
    const doc = await db.collection("profile").doc(PROFILE_DOC_ID).get();
    if (!doc.exists) {
      return NextResponse.json(
        { message: "Profile not found" },
        { status: 404 }
      );
    }
    return NextResponse.json(doc.data(), { status: 200 });
  } catch (error) {
    console.error("Failed to fetch profile:", error);
    return NextResponse.json(
      { message: "Failed to fetch profile" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const authCheck = await requireAdmin();
    if (!authCheck.ok) return authCheck.response;

    const body = await request.json();
    const data = profileSchema.parse(body);
    await db
      .collection("profile")
      .doc(PROFILE_DOC_ID)
      .set(data, { merge: true });
    return NextResponse.json({ message: "Profile updated" }, { status: 200 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { message: "Invalid profile data", details: error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    console.error("Failed to update profile:", error);
    return NextResponse.json(
      { message: "Failed to update profile" },
      { status: 500 }
    );
  }
}
