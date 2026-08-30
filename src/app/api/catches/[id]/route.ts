import { NextResponse } from "next/server";
import { catchInputSchema, toFieldErrors } from "@/lib/validation";
import { apiError, handle, readJson, requireUser } from "@/lib/api";
import { NotFoundError, deleteCatch, updateCatch } from "@/server/services/catches";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;

    const parsed = catchInputSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return apiError(422, { fieldErrors: toFieldErrors(parsed.error) });
    }

    try {
      await updateCatch(id, user.id, parsed.data);
      return NextResponse.json({ ok: true });
    } catch (error) {
      if (error instanceof NotFoundError) {
        // A catch owned by someone else is reported as missing, not forbidden,
        // so the API never confirms that a given id exists.
        return apiError(404, { error: "notFoundTitle" });
      }
      throw error;
    }
  });
}

export async function DELETE(_request: Request, { params }: Params) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;

    try {
      await deleteCatch(id, user.id);
      return NextResponse.json({ ok: true });
    } catch (error) {
      if (error instanceof NotFoundError) {
        return apiError(404, { error: "notFoundTitle" });
      }
      throw error;
    }
  });
}
