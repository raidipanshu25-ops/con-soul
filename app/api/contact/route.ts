import { z } from "zod";
import { db } from "@/config/firebase"; // Admin SDK
import { NextRequest, NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { requireAdmin } from "@/lib/auth-guards";

// Allowed status values
const statusEnum = z.enum(["new", "contacted", "completed", "rejected"]);

// Zod schema for creation
const enquirySchema = z.object({
  id: z.string(),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  mobile: z.string().trim().min(10, "Mobile must be at least 10 digits").max(20),
  serviceType: z.string().trim().min(1).max(120),
  message: z.string().trim().min(5, "Message must be at least 5 characters").max(2000),
  time: z.string(),
  status: statusEnum,
});

// Strict allowlist for admin updates (prevents mass assignment)
const enquiryUpdateSchema = z.object({
  id: z.string().min(1, "Missing enquiry id"),
  status: statusEnum.optional(),
  notes: z.string().trim().max(2000).optional(),
});

// GET: Fetch all enquiries (Admin only)
export async function GET() {
  try {
    const authResult = await requireAdmin();
    if (!authResult.ok) return authResult.response;

    const snapshot = await db
      .collection("enquiries")
      .orderBy("time", "desc")
      .limit(300)
      .get();
    const data = snapshot.docs.map((doc) => doc.data());
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("Error fetching enquiries:", error);
    return NextResponse.json(
      { error: "Failed to fetch enquiries" },
      { status: 500 }
    );
  }
}

// POST: Add a new enquiry (Public)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const id = nanoid(7);
    const data = enquirySchema.parse({
      name: body?.name,
      mobile: body?.mobile,
      serviceType: body?.serviceType,
      message: body?.message,
      id,
      time: new Date().toISOString(),
      status: "new",
    });

    await db.collection("enquiries").add(data);

    return NextResponse.json(
      { message: "Enquiry submitted successfully", requestNumber: id },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid enquiry details", details: error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    console.error("Error submitting enquiry:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

// PUT: Update an enquiry (Admin only)
export async function PUT(request: NextRequest) {
  try {
    const authResult = await requireAdmin();
    if (!authResult.ok) return authResult.response;

    const body = await request.json();
    const parsed = enquiryUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid enquiry update", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { id, ...allowedUpdates } = parsed.data;
    if (Object.keys(allowedUpdates).length === 0) {
      return NextResponse.json(
        { error: "No updatable fields provided" },
        { status: 400 }
      );
    }

    const snapshot = await db
      .collection("enquiries")
      .where("id", "==", id)
      .get();
    if (snapshot.empty) {
      return NextResponse.json(
        { error: "Enquiry not found" },
        { status: 404 }
      );
    }

    const updates = { ...allowedUpdates, updatedAt: new Date().toISOString() };
    const batch = db.batch();
    snapshot.forEach((doc) => {
      batch.update(doc.ref, updates);
    });
    await batch.commit();

    return NextResponse.json(
      { message: "Enquiry updated successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error updating enquiry:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
