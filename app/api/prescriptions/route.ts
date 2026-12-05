import { NextResponse } from "next/server";
import {
  createNotificationRecord,
  createPrescriptionRecord,
  deletePrescriptionRecord,
  getPrescriptionsForPatient,
  updatePrescriptionRecord,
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
      session.role === "doctor" && requestedPatient
        ? requestedPatient
        : session.id;

    const prescriptions = getPrescriptionsForPatient(targetId);
    return NextResponse.json({ success: true, prescriptions });
  } catch (error) {
    console.error("GET /api/prescriptions error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch prescriptions" },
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
    if (session.role !== "doctor") {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const {
      patient_id,
      exercise_name,
      exercise_key,
      target_angle,
      target_reps,
      sets,
      frequency,
      notes,
    } = body;

    if (!patient_id || !exercise_name) {
      return NextResponse.json(
        { success: false, error: "patient_id and exercise_name are required" },
        { status: 400 }
      );
    }

    const newRx = createPrescriptionRecord({
      doctor_id: session.id,
      patient_id,
      exercise_name,
      exercise_key: exercise_key || "knee-flexion",
      target_angle: Number(target_angle) || 90,
      target_reps: Number(target_reps) || 10,
      sets: Number(sets) || 3,
      frequency: frequency || "Daily",
      notes: notes || "",
    });

    emitRealtimeEvent({
      type: "prescription",
      targetUsers: [patient_id],
      targetRole: "doctor",
      payload: newRx,
    });

    const notif = createNotificationRecord({
      user_id: patient_id,
      type: "MILESTONE",
      title: "Exercise Protocol Updated",
      message: `${newRx.exercise_name}: ${newRx.target_angle}° target · ${newRx.sets}x${newRx.target_reps} (${newRx.frequency})`,
      href: "/dashboard",
    });
    emitRealtimeEvent({
      type: "notification",
      targetUsers: [patient_id],
      payload: notif,
    });

    return NextResponse.json({ success: true, prescription: newRx }, { status: 201 });
  } catch (error) {
    console.error("POST /api/prescriptions error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create prescription" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    if (session.role !== "doctor") {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const { id, ...patch } = body;
    if (!id) {
      return NextResponse.json({ success: false, error: "Prescription id required" }, { status: 400 });
    }

    const updated = updatePrescriptionRecord(id, patch);
    if (!updated) {
      return NextResponse.json({ success: false, error: "Prescription not found" }, { status: 404 });
    }

    emitRealtimeEvent({
      type: "prescription",
      targetUsers: [updated.patient_id],
      targetRole: "doctor",
      payload: updated,
    });

    return NextResponse.json({ success: true, prescription: updated });
  } catch (error) {
    console.error("PATCH /api/prescriptions error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update prescription" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    if (session.role !== "doctor") {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ success: false, error: "Missing id" }, { status: 400 });
    }

    const removed = deletePrescriptionRecord(id);
    if (!removed) {
      return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
    }

    emitRealtimeEvent({
      type: "prescription",
      targetRole: "all",
      payload: { deletedId: id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/prescriptions error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete prescription" },
      { status: 500 }
    );
  }
}
