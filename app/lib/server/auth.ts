import crypto from "crypto";
import { cookies } from "next/headers";
import type { UserRecord } from "./db";

export const SESSION_COOKIE = "recoverx_session";
export const LEGACY_COOKIE = "recoverx_auth";

function getSecret(): string {
  return process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "recoverx-clinical-dev-secret-2026";
}

/**
 * Hashes a password with a per-user random salt using Node scrypt.
 * Format: scrypt$<saltHex>$<derivedHex>
 */
export function hashPasswordSecure(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password.trim(), salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

/**
 * Verifies either a modern salted scrypt hash or a legacy unsalted sha256 demo hash.
 */
export function verifyPasswordSecure(password: string, storedHash: string): boolean {
  if (!storedHash) return false;
  const trimmed = password.trim();
  if (storedHash.startsWith("scrypt$")) {
    const [, salt, expectedHex] = storedHash.split("$");
    if (!salt || !expectedHex) return false;
    const derived = crypto.scryptSync(trimmed, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }
  const legacySha = crypto.createHash("sha256").update(trimmed).digest("hex");
  return legacySha === storedHash;
}

export interface SessionTokenPayload {
  id: string;
  email: string;
  role: "patient" | "doctor";
  exp: number;
}

export function signSessionToken(user: Pick<UserRecord, "id" | "email" | "role">): string {
  const payload: SessionTokenPayload = {
    id: user.id,
    email: user.email,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30, // 30 days
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionTokenPayload | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac("sha256", getSecret()).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionTokenPayload;
    if (!parsed.id || !parsed.role || (parsed.exp && parsed.exp < Date.now())) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getAuthSession(): SessionTokenPayload | null {
  try {
    const cookieStore = cookies();
    const signedToken = cookieStore.get(SESSION_COOKIE)?.value;
    const verified = verifySessionToken(signedToken);
    if (verified) return verified;

    // Legacy fallback only if signed cookie is absent (e.g. existing browser tab before upgrade)
    const legacy = cookieStore.get(LEGACY_COOKIE)?.value;
    if (legacy) {
      const parsed = JSON.parse(legacy) as { id?: string; email?: string; role?: "patient" | "doctor" };
      if (parsed?.id && parsed?.role) {
        return {
          id: parsed.id,
          email: parsed.email || "",
          role: parsed.role,
          exp: Date.now() + 3600_000,
        };
      }
    }
  } catch {
    // cookies() unavailable outside request context
  }
  return null;
}

export function sanitizeUser<T extends { passwordHash?: string }>(user: T): Omit<T, "passwordHash"> {
  const clone = { ...user };
  delete clone.passwordHash;
  return clone;
}
