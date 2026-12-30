"use client";

const DEMO_ADMIN_KEY = "nikdarman_live_demo_admin_v1";
export const DEMO_ADMIN_USER = "admin";
export const DEMO_ADMIN_PASS = "Nik@1405";

export function isDemoAdminAuthenticated(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(DEMO_ADMIN_KEY) === "authenticated";
  } catch {
    return false;
  }
}

export function loginDemoAdmin(
  username: string,
  password: string
): { ok: boolean; error?: string } {
  const u = username.trim();
  const p = password.trim();
  if (u !== DEMO_ADMIN_USER || p !== DEMO_ADMIN_PASS) {
    return { ok: false, error: "نام کاربری یا رمز عبور مدیریت نادرست است." };
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(DEMO_ADMIN_KEY, "authenticated");
    } catch {
      // Ignore private browsing quota errors
    }
  }
  return { ok: true };
}

export function forceInstantDemoLogin(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_ADMIN_KEY, "authenticated");
  } catch {
    // Ignore private browsing quota errors
  }
}

export function logoutDemoAdmin(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DEMO_ADMIN_KEY);
  } catch {
    // Ignore storage errors
  }
}
