import { NextResponse } from "next/server";
import {
  createMessageRecord,
  createNotificationRecord,
  findUserById,
  getMessagesBetween,
  markMessagesAsRead,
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
    const peerId =
      searchParams.get("peerId") ||
      (session.role === "patient"
        ? searchParams.get("u1") || "demo-doctor-001"
        : searchParams.get("u2") || "demo-patient-001");

    const selfId = session.id;
    markMessagesAsRead(selfId, peerId);
    const messages = getMessagesBetween(selfId, peerId);
    return NextResponse.json({ success: true, messages });
  } catch (error) {
    console.error("GET /api/messages error:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch messages" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { to_user, text } = body;

    if (!text || !String(text).trim() || !to_user) {
      return NextResponse.json({ error: "Missing required message fields" }, { status: 400 });
    }

    const sender = findUserById(session.id);
    const recipient = findUserById(to_user);

    const newMsg = createMessageRecord({
      from_user: session.id,
      to_user,
      from_role: session.role,
      from_name: sender?.name || (session.role === "doctor" ? "Dr. Meera Kapoor" : "Patient"),
      to_name: recipient?.name || (session.role === "doctor" ? "Patient" : "Dr. Meera Kapoor"),
      text: String(text).trim(),
    });

    emitRealtimeEvent({
      type: "message",
      targetUsers: [session.id, to_user],
      payload: newMsg,
    });

    const notif = createNotificationRecord({
      user_id: to_user,
      type: "MESSAGE",
      title: `New message from ${newMsg.from_name}`,
      message: newMsg.text.slice(0, 80),
      href: recipient?.role === "doctor" ? `/doctor/messages?patientId=${session.id}` : "/messages",
    });
    emitRealtimeEvent({
      type: "notification",
      targetUsers: [to_user],
      payload: notif,
    });

    return NextResponse.json({ success: true, message: newMsg }, { status: 201 });
  } catch (error) {
    console.error("POST /api/messages error:", error);
    return NextResponse.json({ success: false, error: "Failed to send message" }, { status: 500 });
  }
}
