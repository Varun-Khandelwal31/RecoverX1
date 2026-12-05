import { NextResponse } from "next/server";
import { LEGACY_COOKIE, SESSION_COOKIE } from "@/app/lib/server/auth";

export async function POST() {
  const response = NextResponse.json({ success: true, message: "Logged out" });
  response.cookies.delete(SESSION_COOKIE);
  response.cookies.delete(LEGACY_COOKIE);
  return response;
}
