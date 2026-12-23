import { NextRequest, NextResponse } from "next/server";
import { isAllowedImgbbDeleteUrl, requireAdmin } from "@/lib/auth-guards";

export async function POST(request: NextRequest) {
  try {
    const authCheck = await requireAdmin();
    if (!authCheck.ok) return authCheck.response;

    const { deleteUrl } = await request.json();
    if (typeof deleteUrl !== "string" || !isAllowedImgbbDeleteUrl(deleteUrl)) {
      return NextResponse.json({ error: "Invalid deleteUrl" }, { status: 400 });
    }
    const res = await fetch(deleteUrl, {
      method: "DELETE",
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      return NextResponse.json({ error: "Failed to delete image" }, { status: 502 });
    }
    return NextResponse.json({ message: "Image deleted successfully" }, { status: 200 });
  } catch (error) {
    console.error("delete-imgbb error:", error);
    return NextResponse.json({ error: "Failed to delete image" }, { status: 500 });
  }
}
