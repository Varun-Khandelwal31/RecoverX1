import { NextResponse } from "next/server";
import {
  createPrescriptionRecord,
  findUserByEmail,
  getPrescriptionsForPatient,
  updateUser,
  upsertUserRecord,
  verifyPassword,
} from "@/app/lib/server/db";
import {
  buildUpdatedVaultToken,
  hashPasswordSecure,
  readAccountVault,
  sanitizeUser,
  SESSION_COOKIE,
  signSessionToken,
  VAULT_COOKIE,
} from "@/app/lib/server/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    let user = findUserByEmail(normalizedEmail);

    // On serverless hosts (Vercel), recover account from signed httpOnly vault cookie if created in another container
    if (!user) {
      const vaultAccounts = readAccountVault();
      const matched = vaultAccounts.find(
        (u) => u.email.toLowerCase() === normalizedEmail
      );
      if (matched) {
        user = upsertUserRecord(matched);
        if (user.role === "patient" && getPrescriptionsForPatient(user.id).length === 0) {
          createPrescriptionRecord({
            doctor_id: "demo-doctor-001",
            patient_id: user.id,
            exercise_name: "Seated Knee Flexion",
            exercise_key: "knee-flexion",
            target_angle: 90,
            target_reps: 10,
            sets: 3,
            frequency: "Daily",
            notes: "Initial starter protocol.",
          });
        }
      }
    }

    if (!user) {
      return NextResponse.json(
        { error: "Account not found with this email" },
        { status: 404 }
      );
    }

    if (!verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Incorrect password. Please check and try again." },
        { status: 401 }
      );
    }

    // Upgrade legacy SHA-256 hashes seamlessly to salted scrypt on login
    if (!user.passwordHash.startsWith("scrypt$")) {
      user = updateUser(user.id, { passwordHash: hashPasswordSecure(password) }) || user;
    }

    const safeUser = sanitizeUser(user);
    const token = signSessionToken(user);
    const vaultToken = buildUpdatedVaultToken(user);

    const response = NextResponse.json({
      success: true,
      user: safeUser,
      message: "Logged in successfully",
    });

    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.url.startsWith("https://");

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: isHttps,
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
      sameSite: "lax",
    });

    response.cookies.set(VAULT_COOKIE, vaultToken, {
      httpOnly: true,
      secure: isHttps,
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
      sameSite: "lax",
    });

    return response;
  } catch (error) {
    console.error("Login route error:", error);
    return NextResponse.json(
      { error: "Internal server error occurred" },
      { status: 500 }
    );
  }
}
