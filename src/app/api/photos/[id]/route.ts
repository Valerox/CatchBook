import { NextResponse } from "next/server";
import { apiError, handle, requireUser } from "@/lib/api";
import { NotFoundError, assertPhotoOwnership } from "@/server/services/catches";
import { deletePhoto } from "@/server/services/photos";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;

    try {
      // Ownership is proven through the parent catch: a photo of someone else's
      // catch is simply not found for this user.
      await assertPhotoOwnership(id, user.id);
    } catch (error) {
      if (error instanceof NotFoundError) {
        return apiError(404, { error: "notFoundTitle" });
      }
      throw error;
    }

    await deletePhoto(id);
    return NextResponse.json({ ok: true });
  });
}
