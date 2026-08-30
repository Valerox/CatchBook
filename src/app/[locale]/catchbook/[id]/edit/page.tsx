import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { requirePageUser } from "@/server/auth/guard";
import { getUserCatch } from "@/server/services/catches";
import { listSpecies } from "@/server/services/species";
import { toDateInputValue } from "@/lib/units";
import { env } from "@/lib/env";
import { CatchForm } from "@/components/catch-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = getDictionary(locale);
  return { title: dict.catchForm.editTitle, robots: { index: false, follow: false } };
}

export default async function EditCatchPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);
  const user = await requirePageUser(locale);

  const [entry, species] = await Promise.all([
    getUserCatch(id, user.id),
    listSpecies(locale),
  ]);
  if (!entry) notFound();

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold text-ink">
        {dict.catchForm.editTitle}
      </h1>

      <div className="cb-card mt-8 p-5 sm:p-7">
        <CatchForm
          locale={locale}
          dict={dict}
          species={species.map((item) => ({ id: item.id, name: item.name }))}
          maxUploadBytes={env.maxUploadBytes}
          maxPhotos={env.maxPhotosPerCatch}
          initial={{
            id: entry.id,
            speciesId: entry.species.id,
            caughtAt: toDateInputValue(entry.caughtAt),
            lengthMm: entry.lengthMm,
            weightG: entry.weightG,
            location: entry.location,
            privateNote: entry.privateNote,
            photos: entry.photos.map((photo) => ({
              id: photo.id,
              sortOrder: photo.sortOrder,
            })),
          }}
        />
      </div>
    </div>
  );
}
