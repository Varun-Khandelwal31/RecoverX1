import crypto from "crypto";
import { cookies } from "next/headers";
import type { UserRecord } from "./db";

export const SESSION_COOKIE = "recoverx_session";
export const VAULT_COOKIE = "recoverx_vault";
export const LEGACY_COOKIE = "recoverx_auth";

function getSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "recoverx-clinical-dev-secret-2026"
  );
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

export type SafeUserSnapshot = Omit<UserRecord, "passwordHash">;

export interface SessionTokenPayload {
  id: string;
  email: string;
  role: "patient" | "doctor";
  exp: number;
  profile?: SafeUserSnapshot;
}

function signPayload(data: unknown): string {
  const encoded = Buffer.from(JSON.stringify(data), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function verifySignedPayload<T>(token: string | undefined): T | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function signSessionToken(user: UserRecord): string {
  const snapshot = sanitizeUser(user);
  delete (snapshot as { avatarUrl?: string }).avatarUrl;
  const payload: SessionTokenPayload = {
    id: user.id,
    email: user.email,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30, // 30 days
    profile: snapshot,
  };
  return signPayload(payload);
}

export function verifySessionToken(token: string | undefined): SessionTokenPayload | null {
  const parsed = verifySignedPayload<SessionTokenPayload>(token);
  if (!parsed?.id || !parsed?.role) return null;
  if (parsed.exp && parsed.exp < Date.now()) return null;
  return parsed;
}

export function getAuthSession(): SessionTokenPayload | null {
  try {
    const cookieStore = cookies();
    const signedToken = cookieStore.get(SESSION_COOKIE)?.value;
    const verified = verifySessionToken(signedToken);
    if (verified) return verified;

    const legacy = cookieStore.get(LEGACY_COOKIE)?.value;
    if (legacy) {
      const parsed = JSON.parse(legacy) as {
        id?: string;
        email?: string;
        role?: "patient" | "doctor";
      };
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

/**
 * Signed httpOnly vault of user accounts created in this browser so serverless
 * instances without shared disk (/tmp) can still authenticate on subsequent logins.
 */
export function readAccountVault(): UserRecord[] {
  try {
    const cookieStore = cookies();
    const raw = cookieStore.get(VAULT_COOKIE)?.value;
    const parsed = verifySignedPayload<{ accounts?: UserRecord[] }>(raw);
    return Array.isArray(parsed?.accounts) ? parsed.accounts : [];
  } catch {
    return [];
  }
}

export function buildUpdatedVaultToken(user: UserRecord): string {
  const existing = readAccountVault();
  const compactUser: UserRecord = { ...user };
  delete compactUser.avatarUrl;
  const filtered = existing.filter(
    (u) => u.id !== user.id && u.email.toLowerCase() !== user.email.toLowerCase()
  );
  // Keep latest 3 accounts to stay safely below the 4KB browser cookie limit
  const next = [compactUser, ...filtered].slice(0, 3);
  return signPayload({ accounts: next });
}

export function sanitizeUser<T extends { passwordHash?: string }>(
  user: T
): Omit<T, "passwordHash"> {
  const clone = { ...user };
  delete clone.passwordHash;
  return clone;
}
