import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { requirePageUser } from "@/server/auth/guard";
import { listSpecies } from "@/server/services/species";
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
  return { title: dict.catchForm.newTitle, robots: { index: false, follow: false } };
}

export default async function NewCatchPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);
  await requirePageUser(locale);

  const species = await listSpecies(locale);

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold text-ink">
        {dict.catchForm.newTitle}
      </h1>
      <p className="mt-2 text-slate-700">{dict.catchForm.newSubtitle}</p>

      <div className="cb-card mt-8 p-5 sm:p-7">
        <CatchForm
          locale={locale}
          dict={dict}
          species={species.map((item) => ({ id: item.id, name: item.name }))}
          maxUploadBytes={env.maxUploadBytes}
          maxPhotos={env.maxPhotosPerCatch}
        />
      </div>
    </div>
  );
}
