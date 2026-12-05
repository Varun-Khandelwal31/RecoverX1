import { NextResponse } from "next/server";
import {
  createAppointmentRecord,
  createNotificationRecord,
  findUserById,
  getAppointmentsList,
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
    const doctorId =
      session.role === "doctor"
        ? searchParams.get("doctorId") || undefined
        : searchParams.get("doctorId") || undefined;
    const patientId =
      session.role === "patient"
        ? session.id
        : searchParams.get("patientId") || undefined;

    const appointments = getAppointmentsList(doctorId, patientId);
    return NextResponse.json({ success: true, appointments });
  } catch (error) {
    console.error("GET /api/appointments error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch appointments" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { doctor_id, patient_id, date, time, type, duration } = body;

    const resolvedPatientId =
      session.role === "doctor" && patient_id ? patient_id : session.id;
    const resolvedDoctorId = doctor_id || "demo-doctor-001";

    const patient = findUserById(resolvedPatientId);
    const doctor = findUserById(resolvedDoctorId);

    const created = createAppointmentRecord({
      doctor_id: resolvedDoctorId,
      patient_id: resolvedPatientId,
      patient_name: patient?.name || "Patient",
      doctor_name: doctor?.name || "Dr. Meera Kapoor",
      date: date || "Tomorrow",
      time: time || "10:30 AM",
      type: type || "Telehealth Video Consultation",
      duration: duration || "20 min",
      status: "confirmed",
    });

    emitRealtimeEvent({
      type: "appointment",
      targetUsers: [resolvedPatientId, resolvedDoctorId],
      targetRole: "doctor",
      payload: created,
    });

    const docNotif = createNotificationRecord({
      user_id: resolvedDoctorId,
      type: "APPOINTMENT",
      title: `Telehealth Booked: ${created.patient_name}`,
      message: `${created.date} at ${created.time} — ${created.type}`,
      href: "/doctor/dashboard",
    });
    emitRealtimeEvent({
      type: "notification",
      targetUsers: [resolvedDoctorId],
      targetRole: "doctor",
      payload: docNotif,
    });

    return NextResponse.json({ success: true, appointment: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/appointments error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to book appointment" },
      { status: 500 }
    );
  }
}
