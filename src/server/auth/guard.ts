import { redirect } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { getCurrentUser, type SessionUser } from "@/server/auth/session";

/**
 * Page-level auth guard. Every protected page calls this first, so an anonymous
 * visitor is sent to the login screen instead of rendering an empty shell.
 *
 * API routes use `requireUser` from `@/lib/api`, which returns 401 rather than
 * redirecting.
 */
export async function requirePageUser(locale: Locale): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${locale}/login`);
  }
  return user;
}
