import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import type { LoginInput, RegisterInput } from "@/lib/validation";
import type { SessionUser } from "@/server/auth/session";

/**
 * Account creation and credential checking.
 *
 * Emails are private: they identify an account and never leave the server. The
 * display name is the only public identity, so it is unique and validated.
 */

export type RegisterFailure = "emailTaken" | "displayNameTaken";

export class RegistrationError extends Error {
  constructor(readonly reason: RegisterFailure) {
    super(reason);
    this.name = "RegistrationError";
  }
}

export async function registerUser(
  input: RegisterInput,
  locale: string,
): Promise<SessionUser> {
  // Checked up front so the user gets a precise message; the unique constraints
  // below are what actually guarantee it under concurrent signups.
  const [emailTaken, nameTaken] = await Promise.all([
    prisma.user.findUnique({ where: { email: input.email }, select: { id: true } }),
    prisma.user.findUnique({
      where: { displayName: input.displayName },
      select: { id: true },
    }),
  ]);
  if (emailTaken) throw new RegistrationError("emailTaken");
  if (nameTaken) throw new RegistrationError("displayNameTaken");

  const passwordHash = await hashPassword(input.password);

  try {
    return await prisma.user.create({
      data: {
        email: input.email,
        displayName: input.displayName,
        passwordHash,
        locale,
      },
      select: {
        id: true,
        email: true,
        displayName: true,
        locale: true,
        createdAt: true,
      },
    });
  } catch (error) {
    // Two simultaneous signups can both pass the checks above; the database is
    // the arbiter, and its unique violation is translated back into a field error.
    if (isUniqueViolation(error, "email")) throw new RegistrationError("emailTaken");
    if (isUniqueViolation(error, "displayName")) {
      throw new RegistrationError("displayNameTaken");
    }
    throw error;
  }
}

function isUniqueViolation(error: unknown, field: string): boolean {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as { code?: string; meta?: { target?: unknown } };
  if (candidate.code !== "P2002") return false;
  const target = candidate.meta?.target;
  if (Array.isArray(target)) return target.includes(field);
  return typeof target === "string" && target.includes(field);
}

/**
 * Verifies credentials. Returns null for both "no such account" and "wrong
 * password" so the response cannot be used to discover which emails exist.
 */
export async function authenticateUser(input: LoginInput): Promise<SessionUser | null> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      email: true,
      displayName: true,
      locale: true,
      createdAt: true,
      passwordHash: true,
    },
  });

  if (!user) {
    // Spend comparable time on a miss so response timing does not reveal
    // whether the address is registered.
    await verifyPassword(input.password, DUMMY_HASH);
    return null;
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) return null;

  const { passwordHash: _passwordHash, ...sessionUser } = user;
  return sessionUser;
}

/** A structurally valid hash of a value no user can enter, for timing parity. */
const DUMMY_HASH =
  "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$" +
  "Y2F0Y2hib29rLWR1bW15LWhhc2gtZm9yLXRpbWluZy1wYXJpdHktb25seS1ub3QtdXNlZA==";

export async function updateUserLocale(userId: string, locale: string): Promise<void> {
  await prisma.user.update({ where: { id: userId }, data: { locale } });
}
