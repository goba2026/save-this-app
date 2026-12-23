import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, isAuthEnabled, isValidSession } from "./auth";

/** For pages: sends visitors to the login screen unless they're signed in. */
export async function requireSignedIn(returnTo?: string): Promise<void> {
  if (!isAuthEnabled()) return;
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!(await isValidSession(value))) {
    redirect(returnTo ? `/login?next=${encodeURIComponent(returnTo)}` : "/login");
  }
}
