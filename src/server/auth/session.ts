import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

/**
 * Session handling.
 *
 * The cookie carries a random token; the database only ever stores its SHA-256
 * digest. A leaked database therefore does not hand out usable sessions. Tokens
 * are opaque and carry no claims, so a logout or a deleted account takes effect
 * immediately — unlike a self-contained JWT.
 */

const TOKEN_BYTES = 32;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  locale: string;
  createdAt: Date;
}

function sessionDuration(): number {
  return env.sessionDurationDays * 24 * 60 * 60 * 1000;
}

/** Creates a session row and returns the raw token to put in the cookie. */
export async function createSession(userId: string): Promise<{
  token: string;
  expiresAt: Date;
}> {
  const token = randomBytes(TOKEN_BYTES).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionDuration());

  await prisma.session.create({
    data: { id: hashToken(token), userId, expiresAt },
  });

  return { token, expiresAt };
}

/**
 * Looks up the session behind a token. Expired sessions are deleted on sight so
 * the table cannot grow without bound on a long-running Pi install.
 */
export async function resolveSession(token: string): Promise<SessionUser | null> {
  const id = hashToken(token);
  const session = await prisma.session.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          displayName: true,
          locale: true,
          createdAt: true,
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.delete({ where: { id } }).catch(() => undefined);
    return null;
  }

  // Rolling expiry: refresh once the session is past its halfway point, so an
  // active angler is never logged out mid-season, but an idle one still expires.
  const halfLife = sessionDuration() / 2;
  if (session.expiresAt.getTime() - Date.now() < halfLife) {
    await prisma.session
      .update({
        where: { id },
        data: { expiresAt: new Date(Date.now() + sessionDuration()) },
      })
      .catch(() => undefined);
  }

  return session.user;
}

export async function destroySession(token: string): Promise<void> {
  await prisma.session.delete({ where: { id: hashToken(token) } }).catch(() => undefined);
}

/** Removes every session of a user (used when an account is deleted). */
export async function destroyAllSessions(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const store = await cookies();
  store.set(env.sessionCookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProduction,
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(env.sessionCookieName, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProduction,
    path: "/",
    maxAge: 0,
  });
}

export async function readSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(env.sessionCookieName)?.value ?? null;
}

/**
 * The current user for this request, or null. Memoised per request by React's
 * `cache`, so a page that checks auth in the layout and again in the page body
 * only hits the database once.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = await readSessionToken();
  if (!token) return null;
  return resolveSession(token);
});
