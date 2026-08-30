import { beforeEach, describe, expect, it } from "vitest";
import {
  NotFoundError,
  assertCatchOwnership,
  assertPhotoOwnership,
  createCatch,
  deleteCatch,
  getUserCatch,
  listUserCatches,
  updateCatch,
} from "@/server/services/catches";
import { authenticateUser, RegistrationError, registerUser } from "@/server/services/users";
import { prisma } from "@/lib/db";
import { makeCatch, makeUser, resetData, speciesId } from "../helpers";

describe("registration and login", () => {
  beforeEach(resetData);

  it("creates an account and returns no password material", async () => {
    const user = await registerUser(
      { email: "anna@example.com", password: "petriheil2026", displayName: "Anna Fischer" },
      "de",
    );
    expect(user.displayName).toBe("Anna Fischer");
    expect(JSON.stringify(user)).not.toContain("petriheil2026");
    expect("passwordHash" in user).toBe(false);
  });

  it("stores a hash, never the password itself", async () => {
    await registerUser(
      { email: "anna@example.com", password: "petriheil2026", displayName: "Anna Fischer" },
      "de",
    );
    const row = await prisma.user.findUniqueOrThrow({ where: { email: "anna@example.com" } });
    expect(row.passwordHash).not.toContain("petriheil2026");
    expect(row.passwordHash.startsWith("scrypt$")).toBe(true);
  });

  it("rejects a duplicate email and a duplicate display name", async () => {
    await registerUser(
      { email: "anna@example.com", password: "petriheil2026", displayName: "Anna Fischer" },
      "de",
    );

    await expect(
      registerUser(
        { email: "anna@example.com", password: "petriheil2026", displayName: "Someone Else" },
        "de",
      ),
    ).rejects.toThrow(RegistrationError);

    await expect(
      registerUser(
        { email: "other@example.com", password: "petriheil2026", displayName: "Anna Fischer" },
        "de",
      ),
    ).rejects.toMatchObject({ reason: "displayNameTaken" });
  });

  it("authenticates with the right password only", async () => {
    await registerUser(
      { email: "anna@example.com", password: "petriheil2026", displayName: "Anna Fischer" },
      "de",
    );

    const ok = await authenticateUser({ email: "anna@example.com", password: "petriheil2026" });
    expect(ok?.displayName).toBe("Anna Fischer");

    expect(
      await authenticateUser({ email: "anna@example.com", password: "wrong-password" }),
    ).toBeNull();
  });

  it("returns null for an unknown account rather than revealing it", async () => {
    expect(
      await authenticateUser({ email: "nobody@example.com", password: "petriheil2026" }),
    ).toBeNull();
  });
});

describe("catch lifecycle", () => {
  let pike: string;
  let trout: string;

  beforeEach(async () => {
    await resetData();
    pike = await speciesId("hecht");
    trout = await speciesId("bachforelle");
  });

  const input = (overrides: Record<string, unknown> = {}) => ({
    speciesId: pike,
    caughtAt: new Date("2026-07-14T00:00:00.000Z"),
    lengthMm: 960,
    weightG: 8400,
    location: "Chiemsee Nordufer",
    privateNote: "Abends am Kraut",
    ...overrides,
  });

  it("creates a catch and reads it back with its private fields", async () => {
    const anna = await makeUser();
    const created = await createCatch(anna.id, input());

    const entry = await getUserCatch(created.id, anna.id);
    expect(entry).toMatchObject({
      lengthMm: 960,
      weightG: 8400,
      location: "Chiemsee Nordufer",
      privateNote: "Abends am Kraut",
    });
  });

  it("creates a catch with no measurements", async () => {
    const anna = await makeUser();
    const created = await createCatch(anna.id, input({ lengthMm: null, weightG: null }));
    const entry = await getUserCatch(created.id, anna.id);
    expect(entry).toMatchObject({ lengthMm: null, weightG: null });
  });

  it("refuses a species that does not exist", async () => {
    const anna = await makeUser();
    await expect(createCatch(anna.id, input({ speciesId: "no-such-species" }))).rejects.toThrow(
      NotFoundError,
    );
  });

  it("refuses an inactive species", async () => {
    const anna = await makeUser();
    await prisma.fishSpecies.update({ where: { id: trout }, data: { active: false } });
    await expect(createCatch(anna.id, input({ speciesId: trout }))).rejects.toThrow(NotFoundError);
    await prisma.fishSpecies.update({ where: { id: trout }, data: { active: true } });
  });

  it("lists an angler's catches newest first", async () => {
    const anna = await makeUser();
    await makeCatch({ userId: anna.id, speciesId: pike, caughtAt: "2026-05-01T00:00:00.000Z" });
    await makeCatch({ userId: anna.id, speciesId: pike, caughtAt: "2026-08-01T00:00:00.000Z" });
    await makeCatch({ userId: anna.id, speciesId: pike, caughtAt: "2026-06-01T00:00:00.000Z" });

    const list = await listUserCatches(anna.id);
    expect(list.map((c) => c.caughtAt.toISOString().slice(0, 10))).toEqual([
      "2026-08-01",
      "2026-06-01",
      "2026-05-01",
    ]);
  });

  it("lists only the angler's own catches", async () => {
    const anna = await makeUser();
    const max = await makeUser();
    await makeCatch({ userId: anna.id, speciesId: pike });
    await makeCatch({ userId: max.id, speciesId: pike });

    expect(await listUserCatches(anna.id)).toHaveLength(1);
    expect(await listUserCatches(max.id)).toHaveLength(1);
  });

  it("updates a catch, including clearing a measurement", async () => {
    const anna = await makeUser();
    const created = await createCatch(anna.id, input());

    await updateCatch(created.id, anna.id, input({ lengthMm: 990, weightG: null }));

    const entry = await getUserCatch(created.id, anna.id);
    expect(entry).toMatchObject({ lengthMm: 990, weightG: null });
  });

  it("can move a catch to a different species", async () => {
    const anna = await makeUser();
    const created = await createCatch(anna.id, input());
    await updateCatch(created.id, anna.id, input({ speciesId: trout }));
    expect((await getUserCatch(created.id, anna.id))?.species.slug).toBe("bachforelle");
  });

  it("deletes a catch", async () => {
    const anna = await makeUser();
    const created = await createCatch(anna.id, input());
    await deleteCatch(created.id, anna.id);
    expect(await getUserCatch(created.id, anna.id)).toBeNull();
  });

  it("removes photo rows along with the catch", async () => {
    const anna = await makeUser();
    const created = await createCatch(anna.id, input());
    await prisma.catchPhoto.create({
      data: {
        catchId: created.id,
        path: "2026/08/a.webp",
        thumbPath: "2026/08/a-thumb.webp",
        width: 100,
        height: 100,
      },
    });

    await deleteCatch(created.id, anna.id);

    expect(await prisma.catchPhoto.count({ where: { catchId: created.id } })).toBe(0);
  });
});

describe("ownership", () => {
  let pike: string;

  beforeEach(async () => {
    await resetData();
    pike = await speciesId("hecht");
  });

  it("hides another angler's catch rather than reporting it forbidden", async () => {
    const anna = await makeUser();
    const max = await makeUser();
    const annasCatch = await makeCatch({ userId: anna.id, speciesId: pike });

    expect(await getUserCatch(annasCatch, max.id)).toBeNull();
  });

  it("refuses to update or delete another angler's catch", async () => {
    const anna = await makeUser();
    const max = await makeUser();
    const annasCatch = await makeCatch({ userId: anna.id, speciesId: pike, lengthMm: 960 });

    await expect(
      updateCatch(annasCatch, max.id, {
        speciesId: pike,
        caughtAt: new Date("2026-07-14T00:00:00.000Z"),
        lengthMm: 9999,
        weightG: null,
        location: null,
        privateNote: null,
      }),
    ).rejects.toThrow(NotFoundError);

    await expect(deleteCatch(annasCatch, max.id)).rejects.toThrow(NotFoundError);

    // And the catch is untouched.
    expect((await getUserCatch(annasCatch, anna.id))?.lengthMm).toBe(960);
  });

  it("refuses photo operations on another angler's catch", async () => {
    const anna = await makeUser();
    const max = await makeUser();
    const annasCatch = await makeCatch({ userId: anna.id, speciesId: pike });
    const photo = await prisma.catchPhoto.create({
      data: {
        catchId: annasCatch,
        path: "2026/08/b.webp",
        thumbPath: "2026/08/b-thumb.webp",
        width: 100,
        height: 100,
      },
    });

    await expect(assertCatchOwnership(annasCatch, max.id)).rejects.toThrow(NotFoundError);
    await expect(assertPhotoOwnership(photo.id, max.id)).rejects.toThrow(NotFoundError);
    await expect(assertPhotoOwnership(photo.id, anna.id)).resolves.toMatchObject({
      catchId: annasCatch,
    });
  });
});
