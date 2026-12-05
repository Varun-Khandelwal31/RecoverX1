import { NextResponse } from "next/server";
import {
  createNotificationRecord,
  getNotificationsForUser,
  markNotificationsRead,
} from "@/app/lib/server/db";
import { getAuthSession } from "@/app/lib/server/auth";
import { emitRealtimeEvent } from "@/app/lib/server/realtime";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    const notifications = getNotificationsForUser(session.id);
    return NextResponse.json({ success: true, notifications });
  } catch (error) {
    console.error("GET /api/notifications error:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch notifications" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const created = createNotificationRecord({
      user_id: session.id,
      type: body.type || "SESSION_REMINDER",
      title: body.title || "Notification",
      message: body.message || "",
      href: body.href || "/dashboard",
    });
    emitRealtimeEvent({
      type: "notification",
      targetUsers: [session.id],
      payload: created,
    });
    return NextResponse.json({ success: true, notification: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/notifications error:", error);
    return NextResponse.json({ success: false, error: "Failed to create notification" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    const notifications = markNotificationsRead(session.id, body.id);
    return NextResponse.json({ success: true, notifications });
  } catch (error) {
    console.error("PATCH /api/notifications error:", error);
    return NextResponse.json({ success: false, error: "Failed to update notifications" }, { status: 500 });
  }
}
