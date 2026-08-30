import { randomUUID } from "node:crypto";
import sharp from "sharp";
import type { Metadata, OutputInfo, Sharp } from "sharp";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { getPhotoStorage } from "@/server/storage";
import type { ValidationCode } from "@/lib/validation";

/**
 * Catch photos.
 *
 * Every upload is decoded and re-encoded server-side rather than stored as
 * received. That does three jobs at once:
 *  - it proves the bytes really are an image (a renamed script cannot survive
 *    a sharp round-trip), so the declared MIME type is never trusted;
 *  - it strips EXIF, which routinely carries GPS coordinates — this app promises
 *    that a fishing spot stays private, and a geotagged photo would break that
 *    promise more thoroughly than the location field ever could;
 *  - it normalises orientation and size, so a 12 MP phone photo does not have to
 *    be shipped to a phone on a riverbank.
 */

/** Formats accepted from users, checked against sharp's detected format. */
const ACCEPTED_FORMATS = new Set(["jpeg", "jpg", "png", "webp"]);

export class PhotoValidationError extends Error {
  constructor(readonly code: ValidationCode) {
    super(code);
    this.name = "PhotoValidationError";
  }
}

export interface StoredPhoto {
  id: string;
  path: string;
  thumbPath: string;
  width: number;
  height: number;
  sortOrder: number;
}

function storageKey(extensionless: string): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  // Sharding by month keeps directory listings small on a Pi's SD card.
  return `${year}/${month}/${extensionless}`;
}

/**
 * Validates, normalises and stores one image. Returns the storage keys and the
 * dimensions of the display variant.
 */
export async function processAndStorePhoto(data: Buffer): Promise<{
  path: string;
  thumbPath: string;
  width: number;
  height: number;
}> {
  if (data.byteLength > env.maxUploadBytes) {
    throw new PhotoValidationError("fileTooLarge");
  }

  let image: Sharp;
  let metadata: Metadata;
  try {
    // `failOn: "error"` rejects truncated or malformed files instead of
    // silently rendering a partial image.
    image = sharp(data, { failOn: "error" });
    metadata = await image.metadata();
  } catch {
    throw new PhotoValidationError("fileCorrupt");
  }

  if (!metadata.format || !ACCEPTED_FORMATS.has(metadata.format)) {
    throw new PhotoValidationError("fileTypeInvalid");
  }
  if (!metadata.width || !metadata.height) {
    throw new PhotoValidationError("fileCorrupt");
  }

  const base = randomUUID();
  const key = storageKey(`${base}.webp`);
  const thumbKey = storageKey(`${base}-thumb.webp`);

  let display: { data: Buffer; info: OutputInfo };
  let thumb: Buffer;
  try {
    display = await sharp(data, { failOn: "error" })
      // `rotate()` with no argument applies the EXIF orientation, then the
      // metadata (including any GPS tags) is dropped by not calling
      // `withMetadata()` — sharp strips it by default.
      .rotate()
      .resize({
        width: env.imageMaxEdge,
        height: env.imageMaxEdge,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });

    thumb = await sharp(data, { failOn: "error" })
      .rotate()
      .resize({
        width: env.thumbMaxEdge,
        height: env.thumbMaxEdge,
        fit: "cover",
        position: "attention",
      })
      .webp({ quality: 78 })
      .toBuffer();
  } catch {
    throw new PhotoValidationError("fileCorrupt");
  }

  const storage = getPhotoStorage();
  await storage.save(key, display.data);
  try {
    await storage.save(thumbKey, thumb);
  } catch (error) {
    // Never leave a display image behind without its thumbnail.
    await storage.delete(key).catch(() => undefined);
    throw error;
  }

  return {
    path: key,
    thumbPath: thumbKey,
    width: display.info.width,
    height: display.info.height,
  };
}

/**
 * Stores uploaded files against a catch the caller has already proven ownership
 * of. Photos are appended after the existing ones, so the first photo ever added
 * stays the cover until the user says otherwise.
 */
export async function addPhotosToCatch(
  catchId: string,
  files: Buffer[],
): Promise<StoredPhoto[]> {
  if (files.length === 0) return [];

  const existing = await prisma.catchPhoto.count({ where: { catchId } });
  if (existing + files.length > env.maxPhotosPerCatch) {
    throw new PhotoValidationError("tooManyPhotos");
  }

  const stored: StoredPhoto[] = [];
  const writtenKeys: string[] = [];

  try {
    for (const [index, file] of files.entries()) {
      const processed = await processAndStorePhoto(file);
      writtenKeys.push(processed.path, processed.thumbPath);

      const photo = await prisma.catchPhoto.create({
        data: {
          catchId,
          path: processed.path,
          thumbPath: processed.thumbPath,
          width: processed.width,
          height: processed.height,
          sortOrder: existing + index,
        },
      });
      stored.push({
        id: photo.id,
        path: photo.path,
        thumbPath: photo.thumbPath,
        width: photo.width,
        height: photo.height,
        sortOrder: photo.sortOrder,
      });
    }
  } catch (error) {
    // A failed batch must not leave orphaned files on disk.
    const storage = getPhotoStorage();
    await Promise.all(writtenKeys.map((key) => storage.delete(key).catch(() => undefined)));
    await prisma.catchPhoto.deleteMany({ where: { id: { in: stored.map((p) => p.id) } } });
    throw error;
  }

  return stored;
}

/** Deletes one photo and its files. The caller must have verified ownership. */
export async function deletePhoto(photoId: string): Promise<void> {
  const photo = await prisma.catchPhoto.findUnique({ where: { id: photoId } });
  if (!photo) return;

  await prisma.catchPhoto.delete({ where: { id: photoId } });
  await deletePhotoFiles([photo]);

  // Close the gap so sort orders stay 0..n-1 and photo 0 is always the cover.
  await normaliseSortOrder(photo.catchId);
}

/** Removes files for photo rows that are already gone from (or leaving) the DB. */
export async function deletePhotoFiles(
  photos: { path: string; thumbPath: string }[],
): Promise<void> {
  const storage = getPhotoStorage();
  await Promise.all(
    photos.flatMap((photo) => [
      storage.delete(photo.path).catch(() => undefined),
      storage.delete(photo.thumbPath).catch(() => undefined),
    ]),
  );
}

async function normaliseSortOrder(catchId: string): Promise<void> {
  const photos = await prisma.catchPhoto.findMany({
    where: { catchId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });

  await prisma.$transaction(
    photos.map((photo, index) =>
      prisma.catchPhoto.update({ where: { id: photo.id }, data: { sortOrder: index } }),
    ),
  );
}

/**
 * Applies a user-chosen order. `photoIds` must be exactly the catch's photos —
 * a partial or foreign list is rejected rather than silently reordered, which
 * also stops one user from touching another user's photo rows.
 */
export async function reorderPhotos(catchId: string, photoIds: string[]): Promise<void> {
  const photos = await prisma.catchPhoto.findMany({
    where: { catchId },
    select: { id: true },
  });

  const owned = new Set(photos.map((photo) => photo.id));
  const requested = new Set(photoIds);
  if (
    photoIds.length !== photos.length ||
    requested.size !== photoIds.length ||
    photoIds.some((id) => !owned.has(id))
  ) {
    throw new Error("Photo order must list exactly the photos of this catch");
  }

  await prisma.$transaction(
    photoIds.map((id, index) =>
      prisma.catchPhoto.update({ where: { id }, data: { sortOrder: index } }),
    ),
  );
}
