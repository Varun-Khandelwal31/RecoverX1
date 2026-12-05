import { NextResponse } from "next/server";
import {
  createNotificationRecord,
  createSessionRecord,
  findUserById,
  getSessionsForUser,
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
    const requestedUserId = searchParams.get("userId");
    const targetUserId =
      session.role === "doctor" && requestedUserId
        ? requestedUserId
        : session.id;

    const sessions = getSessionsForUser(targetUserId);
    return NextResponse.json({ success: true, sessions });
  } catch (error) {
    console.error("GET /api/sessions error:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch sessions" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      exercise_name,
      exercise_key,
      achieved_angle,
      target_angle,
      avg_angle,
      rep_count,
      correct_reps,
      form_score,
      pain_before,
      pain_after,
      duration_seconds,
      status,
      week_number,
      angle_log,
      feedback_log,
      compensations,
      started_at,
      ended_at,
    } = body;

    const ownerId = session.id;
    const owner = findUserById(ownerId);

    const newSession = createSessionRecord({
      user_id: ownerId,
      exercise_name: exercise_name || "Exercise",
      exercise_key: exercise_key || "knee-flexion",
      achieved_angle: achieved_angle ?? 0,
      target_angle: target_angle ?? 90,
      avg_angle: avg_angle ?? achieved_angle ?? 0,
      rep_count: rep_count ?? 0,
      correct_reps: correct_reps ?? 0,
      form_score:
        form_score ?? (rep_count > 0 ? Math.round((correct_reps / rep_count) * 100) : 100),
      pain_before: pain_before ?? 2,
      pain_after: pain_after ?? 2,
      duration_seconds: duration_seconds ?? 0,
      status: status || "COMPLETED",
      week_number: week_number ?? owner?.week ?? 3,
      angle_log: angle_log || [],
      feedback_log: feedback_log || [],
      compensations: compensations || [],
      started_at: started_at || new Date().toISOString(),
      ended_at: ended_at || new Date().toISOString(),
    });

    emitRealtimeEvent({
      type: "session",
      targetUsers: [ownerId],
      targetRole: "doctor",
      payload: newSession,
    });

    // Notify doctors in real time if patient finished a session or reported high pain
    if (Number(pain_after) >= 7) {
      const alert = createNotificationRecord({
        user_id: "demo-doctor-001",
        type: "PAIN_ALERT",
        title: `High Pain Alert: ${owner?.name || "Patient"}`,
        message: `Reported ${pain_after}/10 pain after ${newSession.exercise_name}.`,
        href: `/doctor/patients/${ownerId}`,
      });
      emitRealtimeEvent({
        type: "notification",
        targetRole: "doctor",
        payload: alert,
      });
    } else {
      const patientNotif = createNotificationRecord({
        user_id: ownerId,
        type:
          newSession.achieved_angle >= newSession.target_angle
            ? "GREAT_PROGRESS"
            : "SESSION_REMINDER",
        title:
          newSession.achieved_angle >= newSession.target_angle
            ? "New ROM Milestone Reached"
            : "Session Saved",
        message: `${newSession.exercise_name}: ${newSession.achieved_angle}° peak · ${newSession.correct_reps}/${newSession.rep_count} reps`,
        href: "/activity",
      });
      emitRealtimeEvent({
        type: "notification",
        targetUsers: [ownerId],
        payload: patientNotif,
      });
    }

    return NextResponse.json({ success: true, session: newSession }, { status: 201 });
  } catch (error) {
    console.error("POST /api/sessions error:", error);
    return NextResponse.json({ success: false, error: "Failed to save session" }, { status: 500 });
  }
}
