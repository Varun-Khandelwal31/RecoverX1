import { NextResponse } from "next/server";
import {
  createUser,
  findPatientByAccessCode,
  findUserByEmail,
  getPatientsList,
  hashPassword,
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
    if (session.role !== "doctor") {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const accessCode = searchParams.get("accessCode");

    if (accessCode) {
      const patient = findPatientByAccessCode(accessCode);
      if (!patient) {
        return NextResponse.json(
          { success: false, error: "No patient found matching this access code" },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, patient });
    }

    const patients = getPatientsList();
    return NextResponse.json({ success: true, patients });
  } catch (error) {
    console.error("GET /api/patients error:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch patients" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    if (session.role !== "doctor") {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const { name, email, phone, surgeryType, side, week, targetRom } = body;

    if (!name || !email) {
      return NextResponse.json(
        { success: false, error: "Patient name and email are required" },
        { status: 400 }
      );
    }

    const existing = findUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { success: false, error: "A user with this email already exists" },
        { status: 409 }
      );
    }

    const created = createUser({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      passwordHash: hashPassword("password123"),
      role: "patient",
      week: Number(week) || 1,
      surgeryType: surgeryType || "Total Knee Replacement",
      surgeryDate: new Date().toISOString().slice(0, 10),
      side: side || "Right",
      surgeon: "Dr. Meera Kapoor",
      hospital: "Apollo Orthopaedic Centre",
      targetRom: Number(targetRom) || 90,
      currentRom: 0,
      phone: phone || "+91 98765 00000",
      accessCode: `RX-${Math.floor(1000 + Math.random() * 9000)}`,
    });

    const refreshed = getPatientsList().find((p) => p.id === created.id);
    emitRealtimeEvent({
      type: "profile",
      targetRole: "doctor",
      payload: refreshed,
    });

    return NextResponse.json({ success: true, patient: refreshed }, { status: 201 });
  } catch (error) {
    console.error("POST /api/patients error:", error);
    return NextResponse.json({ success: false, error: "Failed to add patient" }, { status: 500 });
  }
}
