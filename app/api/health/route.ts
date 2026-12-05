import { NextResponse } from "next/server";
import { getDatabase } from "@/app/lib/server/db";

export async function GET() {
  try {
    const db = getDatabase();
    return NextResponse.json({
      status: "healthy",
      database: "online",
      usersCount: db.users.length,
      sessionsCount: db.sessions.length,
      messagesCount: db.messages.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      { status: "unhealthy", database: "error", error: String(error) },
      { status: 500 }
    );
  }
}
