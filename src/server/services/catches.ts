import { prisma } from "@/lib/db";
import type { CatchInput } from "@/lib/validation";
import { deletePhotoFiles } from "@/server/services/photos";

/**
 * Catch CRUD.
 *
 * Every mutating helper takes the acting `userId` and scopes its `where` clause
 * by it. Ownership is therefore enforced by the query itself: a request for
 * someone else's catch finds nothing, and cannot be talked into finding
 * something by a later branch that forgets to check.
 */

export class NotFoundError extends Error {
  constructor(message = "Not found") {
    super(message);
    this.name = "NotFoundError";
  }
}

const photoSelect = {
  id: true,
  path: true,
  thumbPath: true,
  width: true,
  height: true,
  sortOrder: true,
} as const;

const ownerCatchSelect = {
  id: true,
  caughtAt: true,
  lengthMm: true,
  weightG: true,
  location: true,
  privateNote: true,
  createdAt: true,
  updatedAt: true,
  speciesId: true,
  species: {
    select: { id: true, slug: true, nameDe: true, nameEn: true, image: true, scientificName: true },
  },
  photos: { select: photoSelect, orderBy: { sortOrder: "asc" } },
} as const;

export interface CatchPhotoView {
  id: string;
  path: string;
  thumbPath: string;
  width: number;
  height: number;
  sortOrder: number;
}

/** A catch as its owner sees it — including the private fields. */
export interface OwnerCatchView {
  id: string;
  caughtAt: Date;
  lengthMm: number | null;
  weightG: number | null;
  location: string | null;
  privateNote: string | null;
  createdAt: Date;
  updatedAt: Date;
  species: {
    id: string;
    slug: string;
    nameDe: string;
    nameEn: string;
    scientificName: string;
    image: string;
  };
  photos: CatchPhotoView[];
}

type OwnerCatchRow = {
  id: string;
  caughtAt: Date;
  lengthMm: number | null;
  weightG: number | null;
  location: string | null;
  privateNote: string | null;
  createdAt: Date;
  updatedAt: Date;
  speciesId: string;
  species: {
    id: string;
    slug: string;
    nameDe: string;
    nameEn: string;
    image: string;
    scientificName: string;
  };
  photos: CatchPhotoView[];
};

function toOwnerView(row: OwnerCatchRow): OwnerCatchView {
  return {
    id: row.id,
    caughtAt: row.caughtAt,
    lengthMm: row.lengthMm,
    weightG: row.weightG,
    location: row.location,
    privateNote: row.privateNote,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    species: row.species,
    photos: row.photos,
  };
}

/** The user's own catches, newest first. */
export async function listUserCatches(userId: string): Promise<OwnerCatchView[]> {
  const rows = await prisma.catch.findMany({
    where: { userId },
    select: ownerCatchSelect,
    // `caughtAt` is the angler's ordering; `createdAt` breaks ties between two
    // catches logged for the same day so the list never reshuffles itself.
    orderBy: [{ caughtAt: "desc" }, { createdAt: "desc" }],
  });
  return rows.map(toOwnerView);
}

/** A single catch, but only if it belongs to `userId`. */
export async function getUserCatch(
  catchId: string,
  userId: string,
): Promise<OwnerCatchView | null> {
  const row = await prisma.catch.findFirst({
    where: { id: catchId, userId },
    select: ownerCatchSelect,
  });
  return row ? toOwnerView(row) : null;
}

async function assertSpeciesExists(speciesId: string): Promise<void> {
  const species = await prisma.fishSpecies.findFirst({
    where: { id: speciesId, active: true },
    select: { id: true },
  });
  if (!species) {
    throw new NotFoundError("Unknown species");
  }
}

export async function createCatch(
  userId: string,
  input: CatchInput,
): Promise<{ id: string }> {
  await assertSpeciesExists(input.speciesId);

  const created = await prisma.catch.create({
    data: {
      userId,
      speciesId: input.speciesId,
      caughtAt: input.caughtAt,
      lengthMm: input.lengthMm,
      weightG: input.weightG,
      location: input.location,
      privateNote: input.privateNote,
    },
    select: { id: true },
  });
  return created;
}

/**
 * Updates a catch the user owns. Optional measurements are written as given,
 * so clearing the length field really does remove the value — and with it any
 * record that value was holding.
 */
export async function updateCatch(
  catchId: string,
  userId: string,
  input: CatchInput,
): Promise<void> {
  await assertSpeciesExists(input.speciesId);

  const result = await prisma.catch.updateMany({
    where: { id: catchId, userId },
    data: {
      speciesId: input.speciesId,
      caughtAt: input.caughtAt,
      lengthMm: input.lengthMm,
      weightG: input.weightG,
      location: input.location,
      privateNote: input.privateNote,
    },
  });

  if (result.count === 0) {
    throw new NotFoundError("Catch not found");
  }
}

/**
 * Deletes a catch the user owns, together with its photo rows (cascade) and the
 * files behind them. Records need no cleanup: they are derived on read, so the
 * next-biggest catch becomes the record the moment this row disappears.
 */
export async function deleteCatch(catchId: string, userId: string): Promise<void> {
  const target = await prisma.catch.findFirst({
    where: { id: catchId, userId },
    select: { id: true, photos: { select: { path: true, thumbPath: true } } },
  });

  if (!target) {
    throw new NotFoundError("Catch not found");
  }

  await prisma.catch.delete({ where: { id: target.id } });
  // Files are removed after the row is gone: an orphaned file is recoverable
  // waste, whereas a row pointing at a deleted file is a broken page.
  await deletePhotoFiles(target.photos);
}

/** Confirms `catchId` belongs to `userId`; used by the photo endpoints. */
export async function assertCatchOwnership(
  catchId: string,
  userId: string,
): Promise<void> {
  const owned = await prisma.catch.findFirst({
    where: { id: catchId, userId },
    select: { id: true },
  });
  if (!owned) {
    throw new NotFoundError("Catch not found");
  }
}

/** Confirms a photo belongs to a catch owned by `userId`, and returns its catch. */
export async function assertPhotoOwnership(
  photoId: string,
  userId: string,
): Promise<{ catchId: string }> {
  const photo = await prisma.catchPhoto.findFirst({
    where: { id: photoId, catch: { userId } },
    select: { catchId: true },
  });
  if (!photo) {
    throw new NotFoundError("Photo not found");
  }
  return photo;
}

export async function countUserCatches(userId: string): Promise<number> {
  return prisma.catch.count({ where: { userId } });
}
