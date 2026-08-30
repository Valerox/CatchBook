import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/server/auth/session";
import { getPhotoStorage } from "@/server/storage";

/**
 * Serves catch photos.
 *
 * Catch photos are private. Nothing in the public part of Catchbook shows them —
 * community records carry a name and a measurement, never an image — and a photo
 * can give away a swim far more precisely than the location field ever would. So
 * this route is owner-only rather than relying on an unguessable path.
 *
 * `/uploads/<photoId>`        display image
 * `/uploads/<photoId>/thumb`  thumbnail
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ segments: string[] }> },
) {
  const { segments } = await params;
  const [photoId, variant] = segments;

  if (!photoId || segments.length > 2 || (variant !== undefined && variant !== "thumb")) {
    return new Response("Not found", { status: 404 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const photo = await prisma.catchPhoto.findFirst({
    where: { id: photoId, catch: { userId: user.id } },
    select: { path: true, thumbPath: true },
  });

  // Same 404 whether the photo is missing or belongs to someone else.
  if (!photo) {
    return new Response("Not found", { status: 404 });
  }

  const key = variant === "thumb" ? photo.thumbPath : photo.path;

  try {
    const file = await getPhotoStorage().open(key);
    return new Response(file.stream, {
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(file.size),
        // Immutable content at a stable id, but private: a shared cache must not
        // hand one angler's photo to the next visitor.
        "Cache-Control": "private, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
