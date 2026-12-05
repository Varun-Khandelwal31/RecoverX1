import { NextResponse } from "next/server";
import {
  createCheckinRecord,
  createNotificationRecord,
  findUserById,
  getCheckinsForUser,
} from "@/app/lib/server/db";
import { getAuthSession } from "@/app/lib/server/auth";
import { emitRealtimeEvent } from "@/app/lib/server/realtime";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const requestedUserId = searchParams.get("userId");
    const targetUserId =
      session.role === "doctor" && requestedUserId
        ? requestedUserId
        : session.id;

    const checkins = getCheckinsForUser(targetUserId);
    return NextResponse.json({ success: true, checkins });
  } catch (error) {
    console.error("GET /api/checkins error:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch checkins" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { pain_score, swelling, mood, slept_well, notes, insight } = body;
    const owner = findUserById(session.id);

    const newCheckin = createCheckinRecord({
      user_id: session.id,
      pain_score: Number(pain_score) || 0,
      swelling: swelling || "None",
      mood: mood || "Good",
      slept_well: Boolean(slept_well),
      notes: notes || "",
      insight: insight || "Check-in recorded into clinical database.",
    });

    emitRealtimeEvent({
      type: "checkin",
      targetUsers: [session.id],
      targetRole: "doctor",
      payload: newCheckin,
    });

    if (newCheckin.pain_score >= 7) {
      const alert = createNotificationRecord({
        user_id: "demo-doctor-001",
        type: "PAIN_ALERT",
        title: `Pain Alert: ${owner?.name || "Patient"}`,
        message: `Daily check-in pain ${newCheckin.pain_score}/10 (${newCheckin.swelling} swelling).`,
        href: `/doctor/patients/${session.id}`,
      });
      emitRealtimeEvent({
        type: "notification",
        targetRole: "doctor",
        payload: alert,
      });
    }

    return NextResponse.json({ success: true, checkin: newCheckin }, { status: 201 });
  } catch (error) {
    console.error("POST /api/checkins error:", error);
    return NextResponse.json({ success: false, error: "Failed to record checkin" }, { status: 500 });
  }
}
