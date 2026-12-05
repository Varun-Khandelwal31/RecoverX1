/**
 * Client auth store synchronized with signed httpOnly server sessions.
 */

export type UserRole = "patient" | "doctor";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  week?: number;
  surgeryType?: string;
  surgeryDate?: string;
  side?: string;
  surgeon?: string;
  hospital?: string;
  plan?: string;
  accessCode?: string;
  targetRom?: number;
  currentRom?: number;
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  emergencyName?: string;
  emergencyPhone?: string;
  specialty?: string;
  regNumber?: string;
  telehealthEnabled?: boolean;
  consultSlotMinutes?: number;
  availabilityHours?: string;
  painAlertThreshold?: number;
  missedSessionsAlert?: number;
  romLagAlert?: boolean;
  avatarUrl?: string;
}

const KEY = "recoverx_user";
const LEGACY_KEY = "ag_user";

export function saveUser(user: AuthUser): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(user));
  localStorage.setItem(LEGACY_KEY, JSON.stringify(user));
  window.dispatchEvent(new CustomEvent("recoverx-user-updated", { detail: user }));
}

export function getUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY) || localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function updateUser(patch: Partial<AuthUser>): void {
  const current = getUser();
  if (!current) return;
  saveUser({ ...current, ...patch });
}

export async function updateProfileOnServer(
  patch: Partial<AuthUser> & { regenerateAccessCode?: boolean }
): Promise<AuthUser | null> {
  try {
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.success && data.user) {
      saveUser(data.user);
      return data.user as AuthUser;
    }
  } catch {
    // ignore network error
  }
  return null;
}

export async function clearUser(): Promise<void> {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEY);
  localStorage.removeItem(LEGACY_KEY);
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } catch {
    // ignore
  }
}

export async function syncUserWithServer(): Promise<AuthUser | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch("/api/auth/me", { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.authenticated && data.user) {
      saveUser(data.user);
      return data.user as AuthUser;
    }
    // Server says not authenticated — clear stale localStorage
    localStorage.removeItem(KEY);
    localStorage.removeItem(LEGACY_KEY);
    return null;
  } catch {
    return getUser();
  }
}

/** Returns initials (up to 2 chars) from a full name */
export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .slice(0, 2)
    .join("");
}
