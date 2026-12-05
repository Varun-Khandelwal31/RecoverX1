import { NextResponse } from "next/server";
import { findUserByEmail, createUser, hashPassword } from "@/app/lib/server/db";
import { sanitizeUser, SESSION_COOKIE, signSessionToken } from "@/app/lib/server/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, email, password, role, surgeryType, side } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    if (String(password).length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
        { status: 400 }
      );
    }

    const existing = findUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: "An account already exists with this email" },
        { status: 409 }
      );
    }

    const assignedRole = role === "doctor" ? "doctor" : "patient";
    const displayName =
      name?.trim() || (assignedRole === "doctor" ? "Dr. Healthcare Provider" : "New Patient");

    const created = createUser({
      name: displayName,
      email: String(email).trim().toLowerCase(),
      passwordHash: hashPassword(password),
      role: assignedRole,
      week: 1,
      surgeryType:
        surgeryType || (assignedRole === "patient" ? "Post-Operative Rehabilitation" : undefined),
      side: side || "Right",
      surgeon: assignedRole === "patient" ? "Dr. Meera Kapoor" : undefined,
      hospital: "Apollo Orthopaedic Centre",
      plan: "pro",
      targetRom: 90,
      currentRom: 0,
      accessCode: `RX-${Math.floor(1000 + Math.random() * 9000)}`,
    });

    const safeUser = sanitizeUser(created);
    const token = signSessionToken(created);

    const response = NextResponse.json({
      success: true,
      user: safeUser,
      message: "Account created successfully",
    });

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
      sameSite: "lax",
    });

    return response;
  } catch (error) {
    console.error("Signup route error:", error);
    return NextResponse.json(
      { error: "Internal server error occurred" },
      { status: 500 }
    );
  }
}
