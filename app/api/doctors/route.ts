import { NextResponse } from "next/server";
import { getDoctorsList } from "@/app/lib/server/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const city = searchParams.get("city") || undefined;
    const specialty = searchParams.get("specialty") || undefined;
    const doctors = getDoctorsList(city, specialty);
    return NextResponse.json({ success: true, doctors });
  } catch (error) {
    console.error("GET /api/doctors error:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch doctors" }, { status: 500 });
  }
}
