import { NextResponse } from "next/server";
import {
  getCheckinsForUser,
  getClinicalNotes,
  getPatientsList,
  getPrescriptionsForPatient,
  getReportsList,
  getSessionsForUser,
} from "@/app/lib/server/db";
import { getAuthSession } from "@/app/lib/server/auth";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const patientId = params.id;
    if (session.role !== "doctor" && session.id !== patientId) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const patient = getPatientsList().find((p) => p.id === patientId);
    if (!patient) {
      return NextResponse.json({ success: false, error: "Patient not found" }, { status: 404 });
    }

    const sessions = getSessionsForUser(patientId);
    const checkins = getCheckinsForUser(patientId);
    const prescriptions = getPrescriptionsForPatient(patientId);
    const notes = getClinicalNotes(patientId);
    const reports = getReportsList(patientId);

    return NextResponse.json({
      success: true,
      patient,
      sessions,
      checkins,
      prescriptions,
      notes,
      reports,
    });
  } catch (error) {
    console.error("GET /api/patients/[id] error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch patient details" },
      { status: 500 }
    );
  }
}
