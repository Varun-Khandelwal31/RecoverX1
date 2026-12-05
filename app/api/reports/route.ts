import { NextResponse } from "next/server";
import {
  createNotificationRecord,
  createPrescriptionRecord,
  createReportRecord,
  findUserById,
  getReportsList,
  updateReportStatus,
} from "@/app/lib/server/db";
import { getAuthSession } from "@/app/lib/server/auth";
import { emitRealtimeEvent } from "@/app/lib/server/realtime";

export const dynamic = "force-dynamic";

function mapExerciseKey(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("heel")) return "heel-slides";
  if (n.includes("straight") || n.includes("slr")) return "straight-leg-raise";
  if (n.includes("quad")) return "quad-sets";
  if (n.includes("shoulder")) return "shoulder-abduction";
  return "knee-flexion";
}

export async function GET(req: Request) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const requestedUserId = searchParams.get("userId");
    const targetId =
      session.role === "doctor"
        ? requestedUserId || "all"
        : session.id;

    const reports = getReportsList(targetId);
    return NextResponse.json({ success: true, reports });
  } catch (error) {
    console.error("GET /api/reports error:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch reports" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const owner = findUserById(session.id);

    const prescribedExercises = Array.isArray(body.prescribedExercises)
      ? body.prescribedExercises
      : [];

    const created = createReportRecord({
      user_id: session.id,
      patient_name: owner?.name || "Patient",
      file_name: body.fileName || "discharge-summary.pdf",
      surgery_type: body.surgeryType || owner?.surgeryType || "Post-Operative Rehab",
      surgery_date: body.surgeryDate || null,
      surgeon_name: body.surgeonName || owner?.surgeon || null,
      hospital: body.hospital || owner?.hospital || null,
      operated_side: body.operatedSide || owner?.side || null,
      current_week: Number(body.currentWeek) || owner?.week || 1,
      prescribed_exercises: prescribedExercises,
      allowed_rom: body.allowedROM || { min: 0, max: 90 },
      weight_bearing: body.weightBearing || "As tolerated",
      restrictions: Array.isArray(body.restrictions) ? body.restrictions : [],
      red_flags: Array.isArray(body.redFlags) ? body.redFlags : [],
      follow_up_date: body.followUpDate || null,
      notes: body.notes || "",
      status: body.redFlags?.length > 2 ? "flagged" : "pending",
      ai_summary:
        body.notes ||
        `Report processed for ${body.surgeryType || "rehab"} (${prescribedExercises.length} exercises extracted).`,
    });

    // Materialize prescribed exercises into active prescriptions if none exist yet for those exercises
    for (const ex of prescribedExercises) {
      if (ex?.name) {
        createPrescriptionRecord({
          doctor_id: "demo-doctor-001",
          patient_id: session.id,
          exercise_name: ex.name,
          exercise_key: mapExerciseKey(ex.name),
          target_angle: Number(ex.targetAngle) || created.allowed_rom?.max || 90,
          target_reps: Number(ex.reps) || 10,
          sets: Number(ex.sets) || 3,
          frequency: ex.frequency || "Daily",
          notes: `Extracted from ${created.file_name}`,
        });
      }
    }

    emitRealtimeEvent({
      type: "report",
      targetUsers: [session.id],
      targetRole: "doctor",
      payload: created,
    });

    const docNotif = createNotificationRecord({
      user_id: "demo-doctor-001",
      type: "REPORT_READY",
      title: `New Report: ${created.patient_name}`,
      message: `${created.file_name} uploaded (${created.surgery_type}).`,
      href: "/doctor/reports",
    });
    emitRealtimeEvent({
      type: "notification",
      targetRole: "doctor",
      payload: docNotif,
    });

    return NextResponse.json({ success: true, report: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/reports error:", error);
    return NextResponse.json({ success: false, error: "Failed to save report" }, { status: 500 });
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
    const { id, status } = body;
    if (!id || !["reviewed", "pending", "flagged"].includes(status)) {
      return NextResponse.json({ success: false, error: "Invalid report status" }, { status: 400 });
    }

    const updated = updateReportStatus(id, status);
    if (!updated) {
      return NextResponse.json({ success: false, error: "Report not found" }, { status: 404 });
    }

    emitRealtimeEvent({
      type: "report",
      targetUsers: [updated.user_id],
      targetRole: "doctor",
      payload: updated,
    });

    return NextResponse.json({ success: true, report: updated });
  } catch (error) {
    console.error("PATCH /api/reports error:", error);
    return NextResponse.json({ success: false, error: "Failed to update report" }, { status: 500 });
  }
}
