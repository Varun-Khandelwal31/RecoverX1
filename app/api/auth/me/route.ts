import { NextResponse } from "next/server";
import {
  createPrescriptionRecord,
  findUserByEmail,
  findUserById,
  getPrescriptionsForPatient,
  hashPassword,
  updateUser,
  upsertUserRecord,
  type UserRecord,
} from "@/app/lib/server/db";
import {
  buildUpdatedVaultToken,
  getAuthSession,
  readAccountVault,
  sanitizeUser,
  SESSION_COOKIE,
  signSessionToken,
  VAULT_COOKIE,
} from "@/app/lib/server/auth";
import { emitRealtimeEvent } from "@/app/lib/server/realtime";

export const dynamic = "force-dynamic";

function resolveOrRehydrateUser(session: ReturnType<typeof getAuthSession>): UserRecord | null {
  if (!session) return null;
  let user =
    findUserById(session.id) || (session.email ? findUserByEmail(session.email) : null);

  if (!user) {
    const vaultMatch = readAccountVault().find(
      (u) => u.id === session.id || u.email.toLowerCase() === session.email.toLowerCase()
    );
    if (vaultMatch) {
      user = upsertUserRecord(vaultMatch);
    } else if (session.profile) {
      user = upsertUserRecord({
        ...session.profile,
        passwordHash: hashPassword("password123"),
      } as UserRecord);
    }
    if (user && user.role === "patient" && getPrescriptionsForPatient(user.id).length === 0) {
      createPrescriptionRecord({
        doctor_id: "demo-doctor-001",
        patient_id: user.id,
        exercise_name: "Seated Knee Flexion",
        exercise_key: "knee-flexion",
        target_angle: 90,
        target_reps: 10,
        sets: 3,
        frequency: "Daily",
        notes: "Starter clinical protocol.",
      });
    }
  }
  return user;
}

export async function GET() {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ authenticated: false, user: null });
    }

    const user = resolveOrRehydrateUser(session);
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

    // Ensure user exists in this serverless container before patching
    resolveOrRehydrateUser(session);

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

    const response = NextResponse.json({ success: true, user: safeUser });
    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.url.startsWith("https://");

    response.cookies.set(SESSION_COOKIE, signSessionToken(updated), {
      httpOnly: true,
      secure: isHttps,
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
      sameSite: "lax",
    });

    response.cookies.set(VAULT_COOKIE, buildUpdatedVaultToken(updated), {
      httpOnly: true,
      secure: isHttps,
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
      sameSite: "lax",
    });

    return response;
  } catch (error) {
    console.error("Auth me PATCH error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
