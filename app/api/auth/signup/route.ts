import { NextResponse } from "next/server";
import {
  createNotificationRecord,
  createPrescriptionRecord,
  createUser,
  findUserByEmail,
  hashPassword,
} from "@/app/lib/server/db";
import {
  buildUpdatedVaultToken,
  sanitizeUser,
  SESSION_COOKIE,
  signSessionToken,
  VAULT_COOKIE,
} from "@/app/lib/server/auth";
import { emitRealtimeEvent } from "@/app/lib/server/realtime";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, email, password, role, surgeryType, side } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    if (String(password).length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
        { status: 400 }
      );
    }

    const existing = findUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: "An account already exists with this email" },
        { status: 409 }
      );
    }

    const assignedRole = role === "doctor" ? "doctor" : "patient";
    const displayName =
      name?.trim() || (assignedRole === "doctor" ? "Dr. Healthcare Provider" : "New Patient");

    const created = createUser({
      name: displayName,
      email: String(email).trim().toLowerCase(),
      passwordHash: hashPassword(password),
      role: assignedRole,
      week: 1,
      surgeryType:
        surgeryType || (assignedRole === "patient" ? "Post-Operative Rehabilitation" : undefined),
      side: side || "Right",
      surgeon: assignedRole === "patient" ? "Dr. Meera Kapoor" : undefined,
      hospital: "Apollo Orthopaedic Centre",
      plan: "pro",
      targetRom: 90,
      currentRom: 0,
      accessCode: `RX-${Math.floor(1000 + Math.random() * 9000)}`,
    });

    if (assignedRole === "patient") {
      createPrescriptionRecord({
        doctor_id: "demo-doctor-001",
        patient_id: created.id,
        exercise_name: "Seated Knee Flexion",
        exercise_key: "knee-flexion",
        target_angle: 90,
        target_reps: 10,
        sets: 3,
        frequency: "Daily",
        notes: "Initial starter protocol — move smoothly within comfortable range.",
      });
      createPrescriptionRecord({
        doctor_id: "demo-doctor-001",
        patient_id: created.id,
        exercise_name: "Heel Slides",
        exercise_key: "heel-slides",
        target_angle: 90,
        target_reps: 10,
        sets: 3,
        frequency: "2x daily",
        notes: "Keep heel gliding smoothly along the bed or mat.",
      });
      createNotificationRecord({
        user_id: created.id,
        type: "SESSION_REMINDER",
        title: "Welcome to RecoverX",
        message: "Your starter rehab plan is ready. Start your first session anytime!",
        href: "/session",
      });
      createNotificationRecord({
        user_id: "demo-doctor-001",
        type: "MILESTONE",
        title: `New Patient Joined: ${created.name}`,
        message: `${created.surgeryType || "Post-Op Rehab"} · Code ${created.accessCode}`,
        href: `/doctor/patients/${created.id}`,
      });
    }

    const safeUser = sanitizeUser(created);
    const token = signSessionToken(created);
    const vaultToken = buildUpdatedVaultToken(created);

    emitRealtimeEvent({
      type: "profile",
      targetRole: "doctor",
      payload: safeUser,
    });

    const response = NextResponse.json({
      success: true,
      user: safeUser,
      message: "Account created successfully",
    });

    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.url.startsWith("https://");

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: isHttps,
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
      sameSite: "lax",
    });

    response.cookies.set(VAULT_COOKIE, vaultToken, {
      httpOnly: true,
      secure: isHttps,
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
      sameSite: "lax",
    });

    return response;
  } catch (error) {
    console.error("Signup route error:", error);
    return NextResponse.json(
      { error: "Internal server error occurred" },
      { status: 500 }
    );
  }
}
