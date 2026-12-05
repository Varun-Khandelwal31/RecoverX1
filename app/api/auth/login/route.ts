import { NextResponse } from "next/server";
import { findUserByEmail, updateUser, verifyPassword } from "@/app/lib/server/db";
import {
  hashPasswordSecure,
  sanitizeUser,
  SESSION_COOKIE,
  signSessionToken,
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

    const user = findUserByEmail(email);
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
      updateUser(user.id, { passwordHash: hashPasswordSecure(password) });
    }

    const safeUser = sanitizeUser(user);
    const token = signSessionToken(user);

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

    return response;
  } catch (error) {
    console.error("Login route error:", error);
    return NextResponse.json(
      { error: "Internal server error occurred" },
      { status: 500 }
    );
  }
}
