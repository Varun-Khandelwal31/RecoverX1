import { NextResponse } from "next/server";
import { findUserByEmail, findUserById, updateUser } from "@/app/lib/server/db";
import { getAuthSession, sanitizeUser } from "@/app/lib/server/auth";
import { emitRealtimeEvent } from "@/app/lib/server/realtime";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ authenticated: false, user: null });
    }

    const user =
      findUserById(session.id) || (session.email ? findUserByEmail(session.email) : null);

    if (!user) {
      return NextResponse.json({ authenticated: false, user: null });
    }

    return NextResponse.json({ authenticated: true, user: sanitizeUser(user) });
  } catch (error) {
    console.error("Auth me GET error:", error);
    return NextResponse.json({ authenticated: false, user: null });
  }
}

const ALLOWED_PROFILE_FIELDS = [
  "name",
  "week",
  "surgeryType",
  "surgeryDate",
  "side",
  "surgeon",
  "hospital",
  "plan",
  "accessCode",
  "targetRom",
  "phone",
  "dateOfBirth",
  "gender",
  "emergencyName",
  "emergencyPhone",
  "specialty",
  "regNumber",
  "telehealthEnabled",
  "consultSlotMinutes",
  "availabilityHours",
  "painAlertThreshold",
  "missedSessionsAlert",
  "romLagAlert",
  "avatarUrl",
] as const;

export async function PATCH(req: Request) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const patch: Record<string, unknown> = {};
    for (const key of ALLOWED_PROFILE_FIELDS) {
      if (body[key] !== undefined) {
        patch[key] = body[key];
      }
    }

    if (body.regenerateAccessCode) {
      const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const raw = Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
      patch.accessCode = `${raw.slice(0, 3)}-${raw.slice(3)}`;
    }

    const updated = updateUser(session.id, patch);
    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const safeUser = sanitizeUser(updated);
    emitRealtimeEvent({
      type: "profile",
      targetRole: "doctor",
      targetUsers: [session.id],
      payload: safeUser,
    });

    return NextResponse.json({ success: true, user: safeUser });
  } catch (error) {
    console.error("Auth me PATCH error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
