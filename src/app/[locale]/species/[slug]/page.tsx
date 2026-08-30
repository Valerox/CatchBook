import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SpeciesImage } from "@/components/species-image";
import { format, getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { getSpeciesBySlug } from "@/server/services/species";
import {
  getCommunityRecords,
  getSpeciesLeaderboards,
  getSpeciesProgress,
} from "@/server/services/records";
import { getCurrentUser } from "@/server/auth/session";
import { formatLength, formatWeight } from "@/lib/units";
import { Leaderboard, RecordCard } from "@/components/records";
import { ButtonLink } from "@/components/ui/button";

/*
 * Rendered per request rather than pre-generated: the page shows the signed-in
 * angler's own progress for the species, and community records change as soon as
 * someone logs a bigger fish. Crawlers still receive fully server-rendered HTML.
 */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};

  const species = await getSpeciesBySlug(slug, locale);
  if (!species) return {};

  const title = `${species.name} (${species.scientificName})`;
  return {
    title,
    description: species.description,
    alternates: { canonical: `/${locale}/species/${slug}` },
    openGraph: {
      type: "article",
      title,
      description: species.description,
      url: `/${locale}/species/${slug}`,
      images: [{ url: species.image }],
    },
  };
}

export default async function SpeciesDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);

  const species = await getSpeciesBySlug(slug, locale);
  if (!species) notFound();

  const user = await getCurrentUser();
  const [leaderboards, lengthRecords, weightRecords, progress] = await Promise.all([
    getSpeciesLeaderboards(species.id),
    getCommunityRecords("length"),
    getCommunityRecords("weight"),
    user ? getSpeciesProgress(user.id) : Promise.resolve(null),
  ]);

  const personal = progress?.get(species.id) ?? null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
      <Link
        href={`/${locale}/species`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-600 hover:underline"
      >
        <span aria-hidden="true">&larr;</span> {dict.species.backToSpecies}
      </Link>

      <article className="mt-6">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
          <SpeciesImage
            src={species.image}
            alt={species.name}
            priority
            className="cb-card aspect-[3/2] w-full bg-surface-tint object-cover"
          />

          <div>
            <span className="inline-flex rounded-full bg-surface-tint px-2.5 py-1 text-xs font-medium text-navy-600">
              {species.regionName}
            </span>
            <h1 className="mt-3 text-4xl font-semibold text-ink">
              {species.name}
            </h1>
            <p className="mt-1 text-lg text-slate-600">
              {locale === "de" ? species.nameEn : species.nameDe}
            </p>
            <p className="mt-0.5 text-base italic text-slate-600">{species.scientificName}</p>
            <p className="mt-5 text-pretty leading-relaxed text-slate-800">
              {species.description}
            </p>

            {/* Personal progress, only for a signed-in angler */}
            {user && (
              <div className="mt-6 rounded-xl border border-line bg-surface-tint p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-navy-600">
                  {dict.species.yourRecord}
                </p>
                {personal ? (
                  <>
                    <div className="mt-2 flex flex-wrap gap-x-8 gap-y-2">
                      <div>
                        <p className="text-xs text-slate-600">{dict.catchDetail.length}</p>
                        <p className="text-xl font-semibold text-ink">
                          {personal.bestLengthMm === null
                            ? dict.dashboard.noRecordYet
                            : formatLength(personal.bestLengthMm, locale, dict.units.cm)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-600">{dict.catchDetail.weight}</p>
                        <p className="text-xl font-semibold text-ink">
                          {personal.bestWeightG === null
                            ? dict.dashboard.noRecordYet
                            : formatWeight(personal.bestWeightG, locale, dict.units.kg)}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-slate-600">
                      {format(dict.species.yourCatches, { count: personal.catchCount })}
                    </p>
                  </>
                ) : (
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <p className="text-sm text-slate-700">{dict.species.notCaughtYet}</p>
                    <ButtonLink href={`/${locale}/catchbook/new`} size="sm">
                      {dict.nav.addCatch}
                    </ButtonLink>
                  </div>
                )}
              </div>
            )}

            {/* Community records */}
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <RecordCard
                metric="length"
                entry={lengthRecords.get(species.id)}
                locale={locale}
                dict={dict}
              />
              <RecordCard
                metric="weight"
                entry={weightRecords.get(species.id)}
                locale={locale}
                dict={dict}
              />
            </div>
          </div>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <Leaderboard
            metric="length"
            entries={leaderboards.length}
            locale={locale}
            dict={dict}
          />
          <Leaderboard
            metric="weight"
            entries={leaderboards.weight}
            locale={locale}
            dict={dict}
          />
        </div>
      </article>
    </div>
  );
}
