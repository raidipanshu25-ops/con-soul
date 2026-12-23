import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { generateSlug, parseDateSafe } from "@/frontend/lib/utils";
import { db } from "@/backend/config/firebase";
import { isCallerAdmin, requireAdmin } from "@/backend/lib/auth-guards";



// GET /api/trips/[id]
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        let { id } = await params;

        if (!id) {
            return NextResponse.json(
                { error: "Trip ID is required" },
                { status: 400 }
            );
        }

        // Try direct Firestore document lookup first
        let tripDoc = await db.collection("trips").doc(id).get();

        // If not found by ID, try finding by slug field
        if (!tripDoc.exists) {
            const slugQuery = await db.collection("trips")
                .where("slug", "==", id)
                .limit(1)
                .get();
            if (!slugQuery.empty) {
                tripDoc = slugQuery.docs[0];
                id = tripDoc.id;
            }
        }

        // If still not found, check legacy aliases array so old bookmarked URLs stay working
        if (!tripDoc.exists) {
            const aliasQuery = await db.collection("trips")
                .where("aliases", "array-contains", id)
                .limit(1)
                .get();
            if (!aliasQuery.empty) {
                tripDoc = aliasQuery.docs[0];
                id = tripDoc.id;
            }
        }

        if (!tripDoc.exists) {
            return NextResponse.json(
                { error: "Trip not found" },
                { status: 404 }
            );
        }

        const data = tripDoc.data() || {};
        if (data.status === "archived" && !(await isCallerAdmin())) {
            return NextResponse.json(
                { error: "Trip not found" },
                { status: 404 }
            );
        }

        return NextResponse.json({
            id: tripDoc.id,
            ...data,
        });
    } catch (error) {
        console.error("Error fetching trip:", error);
        return NextResponse.json(
            { error: "Failed to fetch trip" },
            { status: 500 }
        );
    }
}


// PUT /api/trips/[id]
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authResult = await requireAdmin();
        if (!authResult.ok) return authResult.response;

        const { id } = await params;
        const body = await request.json();

        if (!id) {
            return NextResponse.json(
                { error: "Trip ID is required" },
                { status: 400 }
            );
        }

        const tripRef = db.collection("trips").doc(id);
        const tripDoc = await tripRef.get();

        if (!tripDoc.exists) {
            return NextResponse.json(
                { error: "Trip not found" },
                { status: 404 }
            );
        }

        const existingData = tripDoc.data() || {};

        const {
            title,
            destination,
            category,
            description,
            content,
            images,
            status,
            startDate,
            endDate,
            price,
            maxParticipants,
            difficulty,
            duration,
            included,
            notIncluded,
            itinerary,
            mode,
            price_3ac,
            price_sleeper,
            registrationAmount,
            travelRoute,
        } = body;

        const finalTitle = title || existingData.title;
        const nextSlug = generateSlug(finalTitle);
        const prevSlug = typeof existingData.slug === "string" ? existingData.slug : "";

        const updateData: Record<string, unknown> = {
            title: finalTitle,
            slug: nextSlug,
            destination: destination || existingData.destination,
            category: category || existingData.category,
            description: description !== undefined ? description : existingData.description,
            content: content !== undefined ? content : existingData.content,
            images: images !== undefined ? images : existingData.images,
            status: status || existingData.status,
            startDate: parseDateSafe(startDate, existingData.startDate),
            endDate: parseDateSafe(endDate, existingData.endDate),
            price: price !== undefined ? price : existingData.price,
            maxParticipants: maxParticipants !== undefined ? maxParticipants : existingData.maxParticipants,
            difficulty: difficulty || existingData.difficulty,
            duration: duration || existingData.duration,
            included: included !== undefined ? included : existingData.included,
            notIncluded: notIncluded !== undefined ? notIncluded : existingData.notIncluded,
            itinerary: itinerary !== undefined ? (Array.isArray(itinerary) ? itinerary : []) : (existingData.itinerary || []),
            mode: mode || existingData.mode,
            updatedAt: new Date().toISOString(),
        };

        if (prevSlug && prevSlug !== nextSlug) {
            updateData.aliases = FieldValue.arrayUnion(prevSlug);
        }

        // Only include train pricing if mode is train
        if (mode === "train") {
            updateData.price_3ac = price_3ac !== undefined ? price_3ac : existingData.price_3ac;
            updateData.price_sleeper = price_sleeper !== undefined ? price_sleeper : existingData.price_sleeper;
        }

        // Handle registrationAmount (partial payment)
        if (registrationAmount !== undefined) {
            updateData.registrationAmount = registrationAmount > 0 ? registrationAmount : null;
        } else {
            updateData.registrationAmount = existingData.registrationAmount || null;
        }

        // Handle travel route
        if (travelRoute !== undefined) {
            updateData.travelRoute = Array.isArray(travelRoute) ? travelRoute : [];
        } else {
            updateData.travelRoute = existingData.travelRoute || [];
        }

        await tripRef.update(updateData);

        return NextResponse.json(
            {
                message: "Trip updated successfully",
                id,
                data: { id, ...updateData },
            },
            { status: 200 }
        );
    } catch (error) {
        console.error("Error updating trip:", error);
        return NextResponse.json(
            { error: "Failed to update trip" },
            { status: 500 }
        );
    }
}
