import { NextResponse } from "next/server";
import { getEmergencyContact, upsertEmergencyContact } from "@/app/lib/server/db";
import { getAuthSession } from "@/app/lib/server/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    const contact = getEmergencyContact(session.id);
    return NextResponse.json({ success: true, contact });
  } catch (error) {
    console.error("GET /api/emergency error:", error);
    return NextResponse.json({ success: false, error: "Failed to load contact" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const { name, phone } = body;
    if (!name?.trim() || !phone?.trim()) {
      return NextResponse.json({ success: false, error: "Name and phone required" }, { status: 400 });
    }
    const contact = upsertEmergencyContact(session.id, name, phone);
    return NextResponse.json({ success: true, contact });
  } catch (error) {
    console.error("POST /api/emergency error:", error);
    return NextResponse.json({ success: false, error: "Failed to save contact" }, { status: 500 });
  }
}
