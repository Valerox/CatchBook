import { NextResponse } from "next/server";
import { apiError, handle, requireUser } from "@/lib/api";
import { env } from "@/lib/env";
import { NotFoundError, assertCatchOwnership } from "@/server/services/catches";
import { PhotoValidationError, addPhotosToCatch } from "@/server/services/photos";

type Params = { params: Promise<{ id: string }> };

/**
 * Uploads one or more photos to a catch.
 *
 * The declared MIME type is only used to reject obvious junk early; the real
 * check is that `addPhotosToCatch` decodes every file with sharp and re-encodes
 * it, which no non-image can survive.
 */
export async function POST(request: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;

    try {
      await assertCatchOwnership(id, user.id);
    } catch (error) {
      if (error instanceof NotFoundError) {
        return apiError(404, { error: "notFoundTitle" });
      }
      throw error;
    }

    const form = await request.formData().catch(() => null);
    if (!form) {
      return apiError(400, { error: "genericError" });
    }

    const entries = form.getAll("photos").filter((entry): entry is File => entry instanceof File);
    if (entries.length === 0) {
      return apiError(400, { error: "genericError" });
    }
    if (entries.length > env.maxPhotosPerCatch) {
      return apiError(422, { fieldErrors: { photos: ["tooManyPhotos"] } });
    }

    const buffers: Buffer[] = [];
    for (const file of entries) {
      if (file.size > env.maxUploadBytes) {
        return apiError(413, { fieldErrors: { photos: ["fileTooLarge"] } });
      }
      buffers.push(Buffer.from(await file.arrayBuffer()));
    }

    try {
      const photos = await addPhotosToCatch(id, buffers);
      return NextResponse.json({ photos }, { status: 201 });
    } catch (error) {
      if (error instanceof PhotoValidationError) {
        return apiError(422, { fieldErrors: { photos: [error.code] } });
      }
      throw error;
    }
  });
}
