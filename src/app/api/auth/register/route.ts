import { NextResponse } from "next/server";
import { registerSchema, toFieldErrors } from "@/lib/validation";
import { apiError, handle, readJson } from "@/lib/api";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { RegistrationError, registerUser } from "@/server/services/users";
import { createSession, setSessionCookie } from "@/server/auth/session";
import { defaultLocale, isLocale } from "@/i18n/config";

export async function POST(request: Request) {
  return handle(async () => {
    // Single-process limiter; see src/lib/rate-limit.ts.
    const limit = rateLimit(clientKey(request, "register"), 10, 60 * 60 * 1000);
    if (!limit.ok) {
      return apiError(429, { error: "rateLimited" });
    }

    const body = await readJson(request);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(422, { fieldErrors: toFieldErrors(parsed.error) });
    }

    const localeRaw = body.locale;
    const locale = isLocale(typeof localeRaw === "string" ? localeRaw : undefined)
      ? (localeRaw as string)
      : defaultLocale;

    try {
      const user = await registerUser(parsed.data, locale);
      const session = await createSession(user.id);
      await setSessionCookie(session.token, session.expiresAt);
      return NextResponse.json({ ok: true, displayName: user.displayName });
    } catch (error) {
      if (error instanceof RegistrationError) {
        const field = error.reason === "emailTaken" ? "email" : "displayName";
        return apiError(409, { fieldErrors: { [field]: [error.reason] } });
      }
      throw error;
    }
  });
}
