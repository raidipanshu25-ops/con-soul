import { NextRequest, NextResponse } from "next/server";
import { generateSlug, parseDateSafe } from "@/lib/utils";
import { db } from "@/config/firebase";
import {
    createTripSchema,
    updateTripSchema,
    deleteTripSchema,
    listTripsSchema,
} from "@/lib/validations/trip";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { auth } from '@clerk/nextjs/server';

// GET /api/trips - List all trips with optional filters
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);

        const queryResult = listTripsSchema.safeParse({
            category: searchParams.get("category") || undefined,
            status: searchParams.get("status") || undefined,
            page: searchParams.get("page") || "1",
            limit: searchParams.get("limit") || "10",
            featured: searchParams.get("featured") || undefined,
        });

        if (!queryResult.success) {
            return NextResponse.json(
                { error: "Invalid query parameters" },
                { status: 400 }
            );
        }

        const { category, status, page, limit, featured } = queryResult.data;

        let query: FirebaseFirestore.Query = db.collection("trips");

        // Apply filters BEFORE orderBy (Firestore requires where() before orderBy() on different fields)
        if (category) {
            query = query.where("category", "==", category);
        }

        if (status) {
            query = query.where("status", "==", status);
        }

        // Apply ordering after filters
        query = query.orderBy("createdAt", "desc");
        // Get total count for pagination metadata
        const countSnapshot = await query.count().get();
        const total = countSnapshot.data().count;

        // Apply server-side pagination
        const offset = (page - 1) * limit;
        query = query.offset(offset).limit(limit);

        // Execute query
        const snapshot = await query.get();
        // Map documents to array with all fields including new ones
        const trips = snapshot.docs.map((doc) => {
            const data = doc.data();
            return {
                id: doc.id,
                slug: data.slug || "",
                title: data.title || "",
                destination: data.destination || "",
                category: data.category || "",
                description: data.description || "",
                content: data.content || "",
                images: data.images || [],
                status: data.status || "archived",
                startDate: data.startDate || "",
                endDate: data.endDate || "",
                price: data.price || 0,
                maxParticipants: data.maxParticipants || 0,
                difficulty: data.difficulty || "",
                duration: data.duration || "",
                included: data.included || [],
                notIncluded: data.notIncluded || [],
                itinerary: data.itinerary || [],
                mode: data.mode || "bus",
                price_3ac: data.price_3ac || 0,
                price_sleeper: data.price_sleeper || 0,
                registrationAmount: data.registrationAmount || null,
                travelRoute: data.travelRoute || [],
                featured: data.featured || false,
                rating: data.rating || 0,
                reviewCount: data.reviewCount || 0,
                createdAt: data.createdAt,
                updatedAt: data.updatedAt,
                currentParticipants: data.currentParticipants || 0,
            };
        });

        return NextResponse.json({
            data: trips,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        console.error("Error fetching trips:", error);
        return NextResponse.json(
            { error: "Failed to fetch trips" },
            { status: 500 }
        );
    }
}



// POST /api/trips - Create a new trip
export async function POST(request: NextRequest) {
    try {
        const { userId } = await auth();
        const session = await getServerSession(authOptions);

        if (!userId && !session) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }

        const body = await request.json();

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

        if (!title || !destination || !category) {
            return NextResponse.json(
                { error: "Title, destination, and category are required" },
                { status: 400 }
            );
        }

        const slug = generateSlug(title);
        const newTrip: Record<string, unknown> = {
            title,
            slug,
            destination,
            category,
            description,
            content,
            images: images || [],
            status: status || "archived",
            startDate: parseDateSafe(startDate),
            endDate: parseDateSafe(endDate),
            price: price || 0,
            maxParticipants: maxParticipants || 0,
            difficulty: difficulty || "Moderate",
            duration: duration || "",
            included: included || [],
            notIncluded: notIncluded || [],
            itinerary: Array.isArray(itinerary) ? itinerary : [],
            mode: mode || "bus",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            currentParticipants: 0,
        };

        // Only add train pricing if mode is train
        if (mode === "train") {
            newTrip.price_3ac = price_3ac || 0;
            newTrip.price_sleeper = price_sleeper || 0;
        }

        // Add registration amount (partial payment) if provided
        if (registrationAmount && registrationAmount > 0) {
            newTrip.registrationAmount = registrationAmount;
        }

        // Add travel route if provided
        if (travelRoute && Array.isArray(travelRoute) && travelRoute.length > 0) {
            newTrip.travelRoute = travelRoute;
        }

        const tripRef = await db.collection("trips").add(newTrip);

        return NextResponse.json(
            {
                message: "Trip created successfully",
                id: tripRef.id,
                data: { id: tripRef.id, ...newTrip },
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("Error creating trip:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to create trip" },
            { status: 500 }
        );
    }
}

// PUT /api/trips - Update an existing trip
export async function PUT(request: NextRequest) {
    try {
        // Check authentication
        const { userId } = await auth();
        const session = await getServerSession(authOptions);
        if (!userId && !session) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }


        const body = await request.json();

        // Validate request body
        const validationResult = updateTripSchema.safeParse(body);

        if (!validationResult.success) {
            return NextResponse.json(
                {
                    error: "Validation failed",
                    details: validationResult.error.flatten().fieldErrors,
                },
                { status: 400 }
            );
        }

        const { id, ...updateData } = validationResult.data;

        // Check if trip exists
        const tripRef = db.collection("trips").doc(id);
        const tripDoc = await tripRef.get();

        if (!tripDoc.exists) {
            return NextResponse.json(
                { error: "Trip not found" },
                { status: 404 }
            );
        }

        // Update trip with timestamp
        const updatedTrip = {
            ...updateData,
            updatedAt: new Date().toISOString(),
        };

        await tripRef.update(updatedTrip);

        // Fetch updated document
        const updated = await tripRef.get();

        return NextResponse.json({
            message: "Trip updated successfully",
            data: { id: updated.id, ...updated.data() },
        });
    } catch (error) {
        console.error("Error updating trip:", error);
        return NextResponse.json(
            { error: "Failed to update trip" },
            { status: 500 }
        );
    }
}

// DELETE /api/trips - Delete a trip
export async function DELETE(request: NextRequest) {
    try {
        // Check authentication
        const { userId } = await auth();
        const session = await getServerSession(authOptions);
        if (!userId && !session) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }

        const body = await request.json();

        // Validate request body
        const validationResult = deleteTripSchema.safeParse(body);

        if (!validationResult.success) {
            return NextResponse.json(
                {
                    error: "Validation failed",
                    details: validationResult.error.flatten().fieldErrors,
                },
                { status: 400 }
            );
        }

        const { id } = validationResult.data;

        // Check if trip exists
        const tripRef = db.collection("trips").doc(id);
        const tripDoc = await tripRef.get();

        if (!tripDoc.exists) {
            return NextResponse.json(
                { error: "Trip not found" },
                { status: 404 }
            );
        }

        // Delete the trip
        await tripRef.delete();

        return NextResponse.json({
            message: "Trip deleted successfully",
            id,
        });
    } catch (error) {
        console.error("Error deleting trip:", error);
        return NextResponse.json(
            { error: "Failed to delete trip" },
            { status: 500 }
        );
    }
}
