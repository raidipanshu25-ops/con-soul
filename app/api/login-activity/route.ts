import { NextRequest, NextResponse } from "next/server";
import { db } from "@/config/firebase";
import { auth } from "@clerk/nextjs/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { normalizeEmail } from "@/lib/user-lookup";

interface AggregatedTraveler {
  email: string;
  name: string;
  provider: string;
  role: string;
  totalLogins: number;
  lastLoginAt: string;
  createdAt: string;
  sources: Set<string>;
}

function escapeCsvCell(value: unknown): string {
  let s = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(s)) {
    s = "'" + s;
  }
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth();
    const session = await getServerSession(authOptions);
    if (!userId && !session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const format = request.nextUrl.searchParams.get("format");

    if (format === "csv") {
      // Exporting full user email lists requires admin Clerk authentication
      if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const [loginSnap, usersSnap] = await Promise.all([
        db.collection("loginActivity").get(),
        db.collection("users").get(),
      ]);

      const byEmail = new Map<string, AggregatedTraveler>();

      for (const doc of usersSnap.docs) {
        const d = doc.data() || {};
        const email = normalizeEmail(String(d.email || ""));
        if (!email) continue;

        const entry = byEmail.get(email) || {
          email,
          name: "",
          provider: "",
          role: "customer",
          totalLogins: 0,
          lastLoginAt: "",
          createdAt: "",
          sources: new Set<string>(),
        };

        entry.name = entry.name || String(d.name || "").trim();
        entry.provider = entry.provider || String(d.provider || "").trim();
        entry.role = String(d.role || entry.role || "customer").trim();
        const createdAt = String(d.createdAt || "");
        if (createdAt && (!entry.createdAt || createdAt < entry.createdAt)) {
          entry.createdAt = createdAt;
        }
        entry.sources.add("users");
        byEmail.set(email, entry);
      }

      for (const doc of loginSnap.docs) {
        const d = doc.data() || {};
        const email = normalizeEmail(String(d.email || ""));
        if (!email) continue;

        const entry = byEmail.get(email) || {
          email,
          name: "",
          provider: "",
          role: "customer",
          totalLogins: 0,
          lastLoginAt: "",
          createdAt: "",
          sources: new Set<string>(),
        };

        entry.name = String(d.name || entry.name || "").trim();
        entry.provider = String(d.provider || entry.provider || "").trim();
        entry.totalLogins += 1;
        const loginAt = String(d.loginAt || "");
        if (loginAt && (!entry.lastLoginAt || loginAt > entry.lastLoginAt)) {
          entry.lastLoginAt = loginAt;
        }
        entry.sources.add("loginActivity");
        byEmail.set(email, entry);
      }

      const rows = Array.from(byEmail.values()).sort((a, b) =>
        (b.lastLoginAt || b.createdAt || "").localeCompare(
          a.lastLoginAt || a.createdAt || ""
        )
      );

      const header = [
        "Email",
        "Name",
        "Provider",
        "Role",
        "Total Logins",
        "Last Login At",
        "Account Created At",
        "Source",
      ];

      const lines = [
        header.map(escapeCsvCell).join(","),
        ...rows.map((r) =>
          [
            r.email,
            r.name,
            r.provider,
            r.role,
            r.totalLogins,
            r.lastLoginAt,
            r.createdAt,
            Array.from(r.sources).join("+"),
          ]
            .map(escapeCsvCell)
            .join(",")
        ),
      ];

      const dateSlug = new Date().toISOString().slice(0, 10);
      return new NextResponse("\uFEFF" + lines.join("\r\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="consoul-traveler-logins-${dateSlug}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const limitParam = request.nextUrl.searchParams.get("limit");
    const parsedLimit = parseInt(limitParam || "100", 10);
    const limit = Math.min(Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 100, 500);

    const snapshot = await db
      .collection("loginActivity")
      .orderBy("loginAt", "desc")
      .limit(limit)
      .get();

    const activities = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    return NextResponse.json(activities);
  } catch (error) {
    console.error("Error fetching login activity:", error);
    return NextResponse.json(
      { error: "Failed to fetch login activity" },
      { status: 500 }
    );
  }
}
