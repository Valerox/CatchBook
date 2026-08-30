import { NextResponse } from "next/server";
import { clearSessionCookie, destroySession, readSessionToken } from "@/server/auth/session";
import { defaultLocale, isLocale } from "@/i18n/config";

/**
 * Logout is a plain form POST so it works without JavaScript, and a POST rather
 * than a link so it cannot be triggered by a prefetch or an <img> tag.
 */
export async function POST(request: Request) {
  const token = await readSessionToken();
  if (token) {
    await destroySession(token);
  }
  await clearSessionCookie();

  const form = await request.formData().catch(() => null);
  const rawLocale = form?.get("locale");
  const locale = isLocale(typeof rawLocale === "string" ? rawLocale : undefined)
    ? String(rawLocale)
    : defaultLocale;

  return NextResponse.redirect(new URL(`/${locale}`, request.url), { status: 303 });
}
