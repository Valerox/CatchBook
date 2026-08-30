import { prisma } from "@/lib/db";
import { registerUser } from "@/server/services/users";

/**
 * Clears user-generated data between tests while keeping the seeded catalogue.
 * Catches and sessions cascade from `User`, so deleting users is enough, but the
 * explicit order documents the dependency for anyone reading a failing test.
 */
export async function resetData(): Promise<void> {
  await prisma.catchPhoto.deleteMany();
  await prisma.catch.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
}

let counter = 0;

/** Registers a user with unique credentials. */
export async function makeUser(displayName?: string) {
  counter += 1;
  const name = displayName ?? `Angler ${counter}`;
  return registerUser(
    {
      email: `angler${counter}@example.com`,
      password: "petriheil2026",
      displayName: name,
    },
    "de",
  );
}

export async function speciesId(slug: string): Promise<string> {
  const species = await prisma.fishSpecies.findUniqueOrThrow({
    where: { slug },
    select: { id: true },
  });
  return species.id;
}

/**
 * Inserts a catch directly, bypassing validation.
 *
 * `createdAt` is settable because the tie-break between equal measurements is
 * "documented first wins", and a test cannot otherwise control that ordering.
 */
export async function makeCatch(input: {
  userId: string;
  speciesId: string;
  caughtAt?: string;
  lengthMm?: number | null;
  weightG?: number | null;
  createdAt?: string;
  location?: string | null;
  privateNote?: string | null;
}): Promise<string> {
  const row = await prisma.catch.create({
    data: {
      userId: input.userId,
      speciesId: input.speciesId,
      caughtAt: new Date(input.caughtAt ?? "2026-07-01T00:00:00.000Z"),
      lengthMm: input.lengthMm ?? null,
      weightG: input.weightG ?? null,
      location: input.location ?? null,
      privateNote: input.privateNote ?? null,
      ...(input.createdAt ? { createdAt: new Date(input.createdAt) } : {}),
    },
    select: { id: true },
  });
  return row.id;
}
