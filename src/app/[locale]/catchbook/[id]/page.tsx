import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { format, getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/types";
import { SpeciesImage } from "@/components/species-image";
import { requirePageUser } from "@/server/auth/guard";
import { getUserCatch } from "@/server/services/catches";
import {
  compareCatchToCommunity,
  getSpeciesProgress,
  type CommunityComparison,
  type Metric,
} from "@/server/services/records";
import { formatDate, formatLength, formatWeight } from "@/lib/units";
import { PhotoGallery } from "@/components/photo-gallery";
import { DeleteCatchButton } from "@/components/delete-catch-button";
import { ButtonLink } from "@/components/ui/button";
import { SuccessBanner } from "@/components/ui/success-banner";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = getDictionary(locale);
  // A catch page is private; the title stays generic and it is never indexed.
  return { title: dict.catchbook.metaTitle, robots: { index: false, follow: false } };
}

export default async function CatchDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const { saved } = await searchParams;
  const dict = getDictionary(locale);
  const user = await requirePageUser(locale);

  // Scoped by user id: another angler's catch is simply not found.
  const entry = await getUserCatch(id, user.id);
  if (!entry) notFound();

  const comparisonInput = {
    id: entry.id,
    speciesId: entry.species.id,
    createdAt: entry.createdAt,
    lengthMm: entry.lengthMm,
    weightG: entry.weightG,
  };

  const [progress, lengthComparison, weightComparison] = await Promise.all([
    getSpeciesProgress(user.id),
    compareCatchToCommunity(comparisonInput, "length"),
    compareCatchToCommunity(comparisonInput, "weight"),
  ]);

  const speciesBest = progress.get(entry.species.id);
  const isPersonalBest =
    (entry.lengthMm !== null && speciesBest?.bestLengthMm === entry.lengthMm) ||
    (entry.weightG !== null && speciesBest?.bestWeightG === entry.weightG);

  const speciesName = locale === "de" ? entry.species.nameDe : entry.species.nameEn;
  const otherName = locale === "de" ? entry.species.nameEn : entry.species.nameDe;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <SuccessBanner
        message={
          saved === "created"
            ? dict.catchForm.created
            : saved === "updated"
              ? dict.catchForm.updated
              : null
        }
      />

      <Link
        href={`/${locale}/catchbook`}
        className="inline-flex items-center gap-1.5 text-[0.875rem] font-semibold text-navy-600 hover:underline"
      >
        <span aria-hidden="true">&larr;</span> {dict.catchDetail.backToCollection}
      </Link>

      <article className="mt-5 grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:items-start">
        {/* Photos */}
        <div>
          {entry.photos.length > 0 ? (
            <PhotoGallery
              photos={entry.photos.map((photo) => ({
                id: photo.id,
                width: photo.width,
                height: photo.height,
              }))}
              alt={`${speciesName}, ${formatDate(entry.caughtAt, locale)}`}
              dict={dict}
            />
          ) : (
            <div className="cb-card cb-hatch-light flex flex-col items-center gap-4 p-8 sm:flex-row">
              <SpeciesImage
                src={entry.species.image}
                alt={speciesName}
                width={240}
                height={160}
                className="w-40 rounded-xl"
              />
              <p className="text-[0.9375rem] font-medium text-slate-700">
                {dict.catchDetail.noPhotos}
              </p>
            </div>
          )}
        </div>

        {/* Facts */}
        <div className="flex flex-col gap-4">
          <div>
            {isPersonalBest && (
              <p className="mb-2 inline-flex rounded-full bg-navy-100 px-2.5 py-1 text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-navy-600">
                {dict.catchDetail.personalBest}
              </p>
            )}
            <h1 className="text-[2rem] font-extrabold leading-none tracking-[-0.02em] text-ink">
              <Link href={`/${locale}/species/${entry.species.slug}`} className="hover:underline">
                {speciesName}
              </Link>
            </h1>
            <p className="mt-1.5 text-[0.9375rem] font-medium text-slate-700">
              <span className="italic">{entry.species.scientificName}</span> · {otherName}
            </p>
            <p className="text-[0.9375rem] font-medium text-slate-700">
              {formatDate(entry.caughtAt, locale)}
            </p>
          </div>

          {/* Measurements */}
          <div className="grid grid-cols-2 gap-3">
            <div className="cb-tile px-4 py-3.5">
              <p className="cb-caption">{dict.catchDetail.length}</p>
              <p className="mt-1 text-[1.75rem] font-extrabold tabular-nums leading-none text-navy-600">
                {entry.lengthMm === null
                  ? dict.catchDetail.noData
                  : formatLength(entry.lengthMm, locale, dict.units.cm)}
              </p>
            </div>
            <div className="cb-tile px-4 py-3.5">
              <p className="cb-caption">{dict.catchDetail.weight}</p>
              <p className="mt-1 text-[1.75rem] font-extrabold tabular-nums leading-none text-navy-600">
                {entry.weightG === null
                  ? dict.catchDetail.noData
                  : formatWeight(entry.weightG, locale, dict.units.kg)}
              </p>
            </div>
          </div>

          <ComparisonCard comparison={lengthComparison} locale={locale} dict={dict} />
          <ComparisonCard comparison={weightComparison} locale={locale} dict={dict} />

          {/*
            Location and note are the owner-only fields. They are rendered here
            and nowhere else in the application.
          */}
          {(entry.location || entry.privateNote) && (
            <section className="cb-card px-5 py-4">
              <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-surface-tint px-2.5 py-1 text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-slate-700">
                <svg
                  viewBox="0 0 24 24"
                  className="h-3.5 w-3.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <rect x="4" y="10" width="16" height="10" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                </svg>
                {dict.catchDetail.privateBadge}
              </p>

              <dl className="space-y-3">
                {entry.location && (
                  <div>
                    <dt className="cb-caption">{dict.catchDetail.location}</dt>
                    <dd className="mt-0.5 text-[0.9375rem] font-medium text-ink">
                      {entry.location}
                    </dd>
                  </div>
                )}
                {entry.privateNote && (
                  <div>
                    <dt className="cb-caption">{dict.catchDetail.note}</dt>
                    <dd className="mt-0.5 whitespace-pre-wrap text-[0.9375rem] font-medium text-ink">
                      {entry.privateNote}
                    </dd>
                  </div>
                )}
              </dl>
            </section>
          )}

          <div className="flex gap-2">
            <ButtonLink href={`/${locale}/catchbook/${entry.id}/edit`} variant="secondary">
              {dict.common.edit}
            </ButtonLink>
            <DeleteCatchButton catchId={entry.id} locale={locale} dict={dict} />
          </div>
        </div>
      </article>
    </div>
  );
}

/**
 * Places this catch against the community for one metric: the record, who holds
 * it, this catch's rank, and how close it came — the comparison bar from the
 * Fangdetail mockup. Renders nothing when the catch has no value for the metric.
 */
function ComparisonCard({
  comparison,
  locale,
  dict,
}: {
  comparison: CommunityComparison | null;
  locale: Locale;
  dict: Dictionary;
}) {
  if (!comparison) return null;

  const label =
    comparison.metric === "length" ? dict.catchDetail.length : dict.catchDetail.weight;
  const formatValue = (value: number, metric: Metric) =>
    metric === "length"
      ? formatLength(value, locale, dict.units.cm)
      : formatWeight(value, locale, dict.units.kg);

  return (
    <section className="cb-card px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[0.875rem] font-bold text-ink">
          {dict.catchDetail.communityRecord} · {label}
        </h2>
        <p className="text-[0.8125rem] font-semibold text-slate-700">
          {format(dict.catchDetail.yourRank, { rank: comparison.rank })}
        </p>
      </div>

      <p className="mt-1.5 flex items-baseline gap-2">
        <span className="text-[1.5rem] font-extrabold tabular-nums leading-none text-ink">
          {formatValue(comparison.recordValue, comparison.metric)}
        </span>
        <span className="text-[0.8125rem] font-medium text-slate-700">
          {format(dict.catchDetail.communityBy, { name: comparison.recordHolder })}
        </span>
      </p>

      <div
        role="progressbar"
        aria-valuenow={comparison.percentOfRecord}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={dict.catchDetail.communityRecord}
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-tint"
      >
        <div
          className="h-full rounded-full bg-navy-600"
          style={{ width: `${Math.min(100, comparison.percentOfRecord)}%` }}
        />
      </div>

      <p className="mt-2 text-[0.8125rem] font-medium text-slate-700">
        {comparison.holdsRecord
          ? dict.catchDetail.youHoldRecord
          : format(dict.catchDetail.percentOfRecord, { percent: comparison.percentOfRecord })}
      </p>
    </section>
  );
}
