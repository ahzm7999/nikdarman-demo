import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "nikdarman_admin_session";
export const ADMIN_SESSION_VALUE = "nikdarman_authenticated_admin_1405_v1";
export const ADMIN_DEMO_USER = "admin";
export const ADMIN_DEMO_PASS = "Nik@1405";

export function isAdminAuthenticated(): boolean {
  const cookieStore = cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return token === ADMIN_SESSION_VALUE;
}
