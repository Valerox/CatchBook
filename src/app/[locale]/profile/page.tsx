import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { format, getDictionary } from "@/i18n";
import { isLocale, localeNames, localeTags } from "@/i18n/config";
import { requirePageUser } from "@/server/auth/guard";
import { listSpecies } from "@/server/services/species";
import {
  countTop10Placements,
  getSpeciesProgress,
  summarisePersonalStats,
} from "@/server/services/records";
import { formatLength, formatWeight } from "@/lib/units";
import { Avatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = getDictionary(locale);
  return { title: dict.profile.metaTitle, robots: { index: false, follow: false } };
}

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);
  const user = await requirePageUser(locale);

  const [species, progress, top10] = await Promise.all([
    listSpecies(locale),
    getSpeciesProgress(user.id),
    countTop10Placements(user.id),
  ]);

  const stats = summarisePersonalStats(progress);
  const caughtCount = species.filter((item) => progress.has(item.id)).length;
  const openCount = species.length - caughtCount;

  const memberSince = new Intl.DateTimeFormat(localeTags[locale], {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(user.createdAt);

  // The angler's best per species, biggest first, for the records strip.
  const bests = species
    .map((item) => ({ species: item, entry: progress.get(item.id) }))
    .filter(
      (row): row is { species: (typeof species)[number]; entry: NonNullable<typeof row.entry> } =>
        row.entry !== undefined &&
        (row.entry.bestLengthMm !== null || row.entry.bestWeightG !== null),
    )
    .sort((a, b) => (b.entry.bestLengthMm ?? 0) - (a.entry.bestLengthMm ?? 0));

  const tiles = [
    { value: stats.totalCatches, label: dict.profile.statCatches },
    { value: caughtCount, label: dict.profile.statSpecies },
    { value: top10, label: dict.profile.statTop10 },
  ];

  return (
    <>
      {/* Navy identity band, as on the mockup. */}
      <section className="bg-navy-600 text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:py-10">
          <div className="flex items-center gap-4">
            <span className="rounded-full ring-2 ring-white/25">
              <Avatar name={user.displayName} size={64} />
            </span>
            <div>
              <h1 className="text-[1.625rem] font-extrabold tracking-[-0.02em] sm:text-[2rem]">
                {user.displayName}
              </h1>
              <p className="mt-0.5 text-[0.875rem] font-medium text-navy-100/85">
                {format(dict.profile.memberSince, { date: memberSince })}
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-3">
            {tiles.map((tile) => (
              <div
                key={tile.label}
                className="rounded-xl bg-white/10 px-4 py-3 text-center sm:px-6"
              >
                <dd className="text-[1.5rem] font-extrabold tabular-nums leading-none">
                  {tile.value}
                </dd>
                <dt className="mt-1.5 text-[0.75rem] font-semibold text-navy-100/85">
                  {tile.label}
                </dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-6">
          {/* Collection progress */}
          <section className="cb-tile px-5 py-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[1.125rem] font-extrabold text-ink">
                {dict.profile.collection}
              </h2>
              <p className="text-[0.8125rem] font-semibold text-slate-700">
                {format(dict.profile.collectionProgress, {
                  caught: caughtCount,
                  total: species.length,
                })}
              </p>
            </div>

            <div
              role="progressbar"
              aria-valuenow={caughtCount}
              aria-valuemin={0}
              aria-valuemax={species.length}
              aria-label={dict.profile.collection}
              className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white"
            >
              <div
                className="h-full rounded-full bg-navy-600 transition-[width] duration-700"
                style={{
                  width: `${species.length === 0 ? 0 : (caughtCount / species.length) * 100}%`,
                }}
              />
            </div>

            <p className="mt-3 text-[0.875rem] font-medium text-slate-700">
              {openCount === 0
                ? dict.profile.complete
                : format(dict.profile.remaining, { count: openCount })}
            </p>
          </section>

          {/* Personal records */}
          <section>
            <h2 className="cb-caption">{dict.profile.personalRecords}</h2>

            {bests.length === 0 ? (
              <p className="cb-card mt-3 px-5 py-8 text-center text-[0.9375rem] font-medium text-slate-700">
                {dict.profile.noRecords}
              </p>
            ) : (
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {bests.slice(0, 6).map(({ species: item, entry }) => (
                  <li key={item.id} className="cb-card px-4 py-3.5">
                    <p className="text-[0.8125rem] font-semibold text-slate-700">
                      {item.name}
                    </p>
                    <p className="mt-0.5 text-[1.375rem] font-extrabold tabular-nums leading-tight text-navy-600">
                      {entry.bestLengthMm !== null
                        ? formatLength(entry.bestLengthMm, locale, dict.units.cm)
                        : formatWeight(entry.bestWeightG ?? 0, locale, dict.units.kg)}
                    </p>
                    {entry.bestLengthMm !== null && entry.bestWeightG !== null && (
                      <p className="text-[0.8125rem] font-medium tabular-nums text-slate-600">
                        {formatWeight(entry.bestWeightG, locale, dict.units.kg)}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Settings. Only rows that actually do something are listed — the
            mockup's further rows (units, visibility, notifications, account)
            are not implemented yet and would be dead controls. */}
        <section>
          <h2 className="cb-caption">{dict.profile.settings}</h2>

          <div className="cb-card mt-3 divide-y divide-line">
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <span className="text-[0.9375rem] font-semibold text-ink">
                {dict.profile.language}
              </span>
              <span className="text-[0.875rem] font-medium text-slate-700">
                {localeNames[locale]}
              </span>
            </div>
          </div>

          <form action="/api/auth/logout" method="post" className="mt-4">
            <input type="hidden" name="locale" value={locale} />
            <button type="submit" className={`${buttonClass("secondary", "lg")} w-full`}>
              {dict.profile.logout}
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
