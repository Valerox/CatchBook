import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SpeciesImage } from "@/components/species-image";
import { format, getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { listRegions, listSpecies } from "@/server/services/species";
import { EmptyState } from "@/components/ui/empty-state";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = getDictionary(locale);
  return {
    title: dict.species.metaTitle,
    description: dict.species.metaDescription,
    alternates: { canonical: `/${locale}/species` },
    openGraph: {
      title: dict.species.metaTitle,
      description: dict.species.metaDescription,
      url: `/${locale}/species`,
    },
  };
}

export default async function SpeciesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; region?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);

  const { q, region } = await searchParams;
  const [species, regions] = await Promise.all([
    listSpecies(locale, { search: q, regionCode: region }),
    listRegions(locale),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
      <header>
        <h1 className="text-4xl font-semibold text-ink">
          {dict.species.title}
        </h1>
        <p className="mt-2 max-w-2xl text-pretty text-slate-700">{dict.species.subtitle}</p>
      </header>

      {/*
        A plain GET form: filtering works without JavaScript, every result set has
        a shareable URL, and search engines can crawl the unfiltered page.
      */}
      <form method="get" className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="q" className="cb-label">
            {dict.common.search}
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={q ?? ""}
            placeholder={dict.species.searchPlaceholder}
            className="cb-field"
          />
        </div>

        <div className="sm:w-56">
          <label htmlFor="region" className="cb-label">
            {dict.species.regionFilter}
          </label>
          <select id="region" name="region" defaultValue={region ?? ""} className="cb-field">
            <option value="">{dict.species.allRegions}</option>
            {regions.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="h-11 rounded-xl bg-navy-600 px-5 font-semibold text-white transition hover:bg-navy-700"
        >
          {dict.common.search}
        </button>
      </form>

      <p aria-live="polite" className="mt-6 text-sm text-slate-600">
        {species.length === 1
          ? dict.species.resultCountOne
          : format(dict.species.resultCount, { count: species.length })}
      </p>

      {species.length === 0 ? (
        <EmptyState
          className="mt-6"
          title={dict.species.noResults}
          body={dict.species.noResultsHint}
        />
      ) : (
        <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {species.map((item) => (
            <li key={item.id}>
              <Link
                href={`/${locale}/species/${item.slug}`}
                className="cb-card group flex h-full flex-col overflow-hidden transition hover:shadow-[var(--shadow-card-hover)] focus-visible:shadow-[var(--shadow-card-hover)]"
              >
                <SpeciesImage
                  src={item.image}
                  alt={item.name}
                  className="aspect-[3/2] w-full bg-surface-tint object-cover transition duration-500 group-hover:scale-[1.03]"
                />
                <div className="flex flex-1 flex-col p-5">
                  <h2 className="text-xl font-semibold text-ink">
                    {item.name}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {locale === "de" ? item.nameEn : item.nameDe}
                  </p>
                  <p className="mt-0.5 text-sm italic text-slate-600">
                    {item.scientificName}
                  </p>
                  <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-700">
                    {item.description}
                  </p>
                  <span className="mt-4 inline-flex w-fit rounded-full bg-surface-tint px-2.5 py-1 text-xs font-medium text-navy-600">
                    {item.regionName}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
