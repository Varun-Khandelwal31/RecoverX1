import { NextResponse } from "next/server";
import {
  createClinicalNoteRecord,
  findUserById,
  getClinicalNotes,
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
    const requestedPatient = searchParams.get("patientId");
    const targetId =
      session.role === "doctor"
        ? requestedPatient || "all"
        : session.id;

    const notes = getClinicalNotes(targetId);
    return NextResponse.json({ success: true, notes });
  } catch (error) {
    console.error("GET /api/notes error:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch notes" }, { status: 500 });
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
    const { patient_id, note, type } = body;
    if (!patient_id || !note || !String(note).trim()) {
      return NextResponse.json(
        { success: false, error: "patient_id and note text are required" },
        { status: 400 }
      );
    }

    const doctor = findUserById(session.id);
    const patient = findUserById(patient_id);

    const created = createClinicalNoteRecord({
      doctor_id: session.id,
      patient_id,
      patient_name: patient?.name || "Patient",
      author_name: doctor?.name || "Dr. Meera Kapoor",
      note: String(note).trim(),
      type: ["progress", "concern", "milestone"].includes(type) ? type : "progress",
    });

    emitRealtimeEvent({
      type: "clinical_note",
      targetUsers: [patient_id],
      targetRole: "doctor",
      payload: created,
    });

    return NextResponse.json({ success: true, note: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/notes error:", error);
    return NextResponse.json({ success: false, error: "Failed to save note" }, { status: 500 });
  }
}
