import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { format, getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/types";
import { SpeciesImage } from "@/components/species-image";
import { requirePageUser } from "@/server/auth/guard";
import { listSpecies } from "@/server/services/species";
import { getSpeciesProgress, summarisePersonalStats, type SpeciesProgress } from "@/server/services/records";
import { formatLength, formatWeight } from "@/lib/units";
import { ButtonLink } from "@/components/ui/button";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = getDictionary(locale);
  return { title: dict.dashboard.metaTitle, robots: { index: false, follow: false } };
}

type Filter = "all" | "caught" | "open";

function parseFilter(value: string | undefined): Filter {
  return value === "caught" || value === "open" ? value : "all";
}

export default async function DashboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; filter?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);
  const user = await requirePageUser(locale);

  const { q, filter: filterParam } = await searchParams;
  const filter = parseFilter(filterParam);

  const [species, progress] = await Promise.all([
    listSpecies(locale, { search: q }),
    getSpeciesProgress(user.id),
  ]);

  // Totals are always for the whole catalogue, never for the filtered view —
  // otherwise "8 to go" would change every time the angler typed in the search.
  const allSpecies = q ? await listSpecies(locale) : species;
  const stats = summarisePersonalStats(progress);
  const caughtCount = allSpecies.filter((item) => progress.has(item.id)).length;
  const openCount = allSpecies.length - caughtCount;

  const visible = species.filter((item) => {
    if (filter === "caught") return progress.has(item.id);
    if (filter === "open") return !progress.has(item.id);
    return true;
  });

  const tiles = [
    { value: String(stats.totalCatches), label: dict.dashboard.statCatches },
    { value: String(caughtCount), label: dict.dashboard.statSpeciesCaught },
    { value: String(openCount), label: dict.dashboard.statSpeciesOpen },
  ];

  const chips: { key: Filter; label: string }[] = [
    { key: "all", label: dict.dashboard.filterAll },
    { key: "caught", label: dict.dashboard.filterCaught },
    { key: "open", label: dict.dashboard.filterOpen },
  ];

  const chipHref = (key: Filter) => {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (key !== "all") search.set("filter", key);
    const query = search.toString();
    return `/${locale}/dashboard${query ? `?${query}` : ""}`;
  };

  return (
    <>
      {/* Greeting band, white against the sunken page background. */}
      <section className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:py-10">
          <div>
            <h1 className="text-[1.75rem] font-extrabold tracking-[-0.02em] text-ink sm:text-[2.125rem]">
              {format(dict.dashboard.greeting, { name: user.displayName })}{" "}
              <span aria-hidden="true">👋</span>
            </h1>
            <p className="mt-1.5 text-[0.9375rem] font-medium text-slate-700">
              {openCount === 0
                ? dict.dashboard.complete
                : format(dict.dashboard.remaining, { count: openCount })}
            </p>
          </div>

          <dl className="grid grid-cols-3 gap-3">
            {tiles.map((tile) => (
              <div key={tile.label} className="cb-tile px-4 py-3 text-center sm:px-6">
                <dd className="text-[1.75rem] font-extrabold tabular-nums leading-none text-navy-600">
                  {tile.value}
                </dd>
                <dt className="mt-1.5 text-[0.75rem] font-semibold text-slate-700">
                  {tile.label}
                </dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/*
          Search and filter are a plain GET form so both work without JavaScript
          and every view has a shareable URL.
        */}
        <form
          method="get"
          className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="flex items-baseline gap-3">
            <h2 className="text-[1.375rem] font-extrabold tracking-[-0.02em] text-ink">
              {dict.dashboard.collection}
            </h2>
            <p className="text-[0.8125rem] font-medium text-slate-700">
              {format(dict.dashboard.collectionCount, {
                caught: caughtCount,
                total: allSpecies.length,
              })}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex gap-2">
              <label htmlFor="q" className="sr-only">
                {dict.common.search}
              </label>
              <input
                id="q"
                name="q"
                type="search"
                defaultValue={q ?? ""}
                placeholder={dict.dashboard.searchPlaceholder}
                className="cb-field sm:w-64"
              />
              {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
              <button type="submit" className="cb-chip">
                {dict.common.search}
              </button>
            </div>

            <div role="group" aria-label={dict.dashboard.filterAll} className="flex gap-2">
              {chips.map((chip) => (
                <Link
                  key={chip.key}
                  href={chipHref(chip.key)}
                  data-active={chip.key === filter ? "true" : undefined}
                  aria-current={chip.key === filter ? "true" : undefined}
                  className="cb-chip"
                >
                  {chip.label}
                </Link>
              ))}
            </div>
          </div>
        </form>

        {stats.totalCatches === 0 && (
          <div className="cb-tile mt-6 px-5 py-4">
            <p className="text-[0.9375rem] font-bold text-ink">{dict.dashboard.emptyTitle}</p>
            <p className="mt-1 text-[0.875rem] font-medium text-slate-700">
              {dict.dashboard.emptyBody}
            </p>
            <ButtonLink href={`/${locale}/catchbook/new`} size="sm" className="mt-4">
              {dict.nav.addCatch}
            </ButtonLink>
          </div>
        )}

        {visible.length === 0 ? (
          <p className="cb-card mt-6 px-6 py-12 text-center text-[0.9375rem] font-medium text-slate-700">
            {q ? dict.species.noResults : dict.dashboard.noFilterResults}
          </p>
        ) : (
          <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {visible.map((item) => (
              <li key={item.id}>
                <SpeciesProgressCard
                  locale={locale}
                  dict={dict}
                  slug={item.slug}
                  name={item.name}
                  otherName={locale === "de" ? item.nameEn : item.nameDe}
                  image={item.image}
                  progress={progress.get(item.id) ?? null}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

/**
 * One tile in the collection grid. Caught species show the angler's bests in
 * full colour; species still to go keep their illustration but are muted, so the
 * grid reads as a collection to complete rather than a list of failures.
 */
function SpeciesProgressCard({
  locale,
  dict,
  slug,
  name,
  otherName,
  image,
  progress,
}: {
  locale: Locale;
  dict: Dictionary;
  slug: string;
  name: string;
  otherName: string;
  image: string;
  progress: SpeciesProgress | null;
}) {
  const caught = progress !== null;
  const measurements = [
    progress?.bestLengthMm != null
      ? formatLength(progress.bestLengthMm, locale, dict.units.cm)
      : null,
    progress?.bestWeightG != null
      ? formatWeight(progress.bestWeightG, locale, dict.units.kg)
      : null,
  ].filter(Boolean);

  return (
    <Link
      href={`/${locale}/species/${slug}`}
      className="cb-card group flex h-full flex-col overflow-hidden transition hover:border-line-strong hover:shadow-[var(--shadow-raised)]"
    >
      <div className="relative">
        {/* Decorative: the heading below already names the species, so an alt
            text here would make a screen reader announce it twice. */}
        <SpeciesImage
          src={image}
          alt=""
          className={`aspect-[4/3] w-full bg-surface-tint object-cover transition duration-500 ${
            caught ? "" : "opacity-40 grayscale group-hover:opacity-65"
          }`}
        />
        {caught && (
          <span
            data-caught="true"
            className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-navy-600 text-white shadow-[var(--shadow-raised)]"
          >
            <span className="sr-only">{dict.dashboard.caught}</span>
            <svg
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m5 12 5 5L19 7" />
            </svg>
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-3.5 py-3">
        <h3 className="text-[0.9375rem] font-bold leading-tight text-ink">{name}</h3>
        <p className="text-[0.75rem] font-medium text-slate-600">{otherName}</p>

        {caught ? (
          <div className="mt-auto flex items-end justify-between gap-2 border-t border-line pt-2.5">
            <p className="text-[0.8125rem] font-bold tabular-nums text-navy-600">
              {measurements.length > 0
                ? measurements.join(" · ")
                : format(dict.species.yourCatches, { count: progress.catchCount })}
            </p>
            <span className="cb-caption shrink-0" title={dict.catchDetail.personalBest}>
              {dict.dashboard.personalBestShort}
            </span>
          </div>
        ) : (
          <p className="mt-auto border-t border-line pt-2.5 text-[0.8125rem] font-medium text-slate-600">
            {dict.dashboard.notCaught}
          </p>
        )}
      </div>
    </Link>
  );
}
