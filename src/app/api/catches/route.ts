import { NextResponse } from "next/server";
import { catchInputSchema, toFieldErrors } from "@/lib/validation";
import { apiError, handle, readJson, requireUser } from "@/lib/api";
import { NotFoundError, createCatch } from "@/server/services/catches";

export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireUser();

    const parsed = catchInputSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return apiError(422, { fieldErrors: toFieldErrors(parsed.error) });
    }

    try {
      const created = await createCatch(user.id, parsed.data);
      return NextResponse.json({ id: created.id }, { status: 201 });
    } catch (error) {
      if (error instanceof NotFoundError) {
        return apiError(422, { fieldErrors: { speciesId: ["speciesUnknown"] } });
      }
      throw error;
    }
  });
}
