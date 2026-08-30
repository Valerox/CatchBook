import { NextResponse } from "next/server";
import { loginSchema, toFieldErrors } from "@/lib/validation";
import { apiError, handle, readJson } from "@/lib/api";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { authenticateUser } from "@/server/services/users";
import { createSession, setSessionCookie } from "@/server/auth/session";

export async function POST(request: Request) {
  return handle(async () => {
    const limit = rateLimit(clientKey(request, "login"), 10, 15 * 60 * 1000);
    if (!limit.ok) {
      return apiError(429, { error: "rateLimited" });
    }

    const body = await readJson(request);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(422, { fieldErrors: toFieldErrors(parsed.error) });
    }

    const user = await authenticateUser(parsed.data);
    if (!user) {
      // One message for both causes, so the response cannot enumerate accounts.
      return apiError(401, { error: "invalidCredentials" });
    }

    const session = await createSession(user.id);
    await setSessionCookie(session.token, session.expiresAt);
    return NextResponse.json({ ok: true, displayName: user.displayName });
  });
}
