import { NextResponse } from "next/server";
import { apiError, handle, readJson, requireUser } from "@/lib/api";
import { photoOrderSchema } from "@/lib/validation";
import { NotFoundError, assertCatchOwnership } from "@/server/services/catches";
import { reorderPhotos } from "@/server/services/photos";

type Params = { params: Promise<{ id: string }> };

/** Sets the photo order; index 0 becomes the cover image. */
export async function PUT(request: Request, { params }: Params) {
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

    const parsed = photoOrderSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return apiError(422, { error: "genericError" });
    }

    try {
      await reorderPhotos(id, parsed.data.photoIds);
    } catch {
      // reorderPhotos rejects any list that is not exactly this catch's photos.
      return apiError(422, { error: "genericError" });
    }

    return NextResponse.json({ ok: true });
  });
}
