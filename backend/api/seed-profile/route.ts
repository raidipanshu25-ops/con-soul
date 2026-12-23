import { NextResponse } from "next/server";
import { db } from "@/backend/config/firebase";
import { requireAdmin } from "@/backend/lib/auth-guards";
export async function GET() {
    try {
        const authCheck = await requireAdmin();
        if (!authCheck.ok) return authCheck.response;
        const profileData = {
            name: "CONSOUL INDIA",
            bio: "Expeditions for the Soul",
            photo: "",
            phoneNumbers: ["+91-9876543210"],
            email: "consoulindia@gmail.com",
            address: "Bilaspur, Chhattisgarh, India",
            whatsapp: "+91-9876543210",
            experience: "5+ Years",
            workingHours: "Mon - Sat: 10:00 AM - 7:00 PM",
            description: "Curating immersive travel experiences designed for the soul.",
            bankName: "",
            accountNo: "",
            ifscCode: "",
            upiId: "",
            upiQrCode: ""
        };

        await db.collection("profile").doc("main").set(profileData, { merge: true });

        return NextResponse.json({ message: "Profile seeded successfully", data: profileData });
    } catch (error) {
        return NextResponse.json({ error: "Failed to seed profile" }, { status: 500 });
    }
}
