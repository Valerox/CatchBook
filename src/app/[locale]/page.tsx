import { notFound } from "next/navigation";
import { SpeciesImage } from "@/components/species-image";
import { getDictionary, format } from "@/i18n";
import { isLocale, localeTags } from "@/i18n/config";
import { getCurrentUser } from "@/server/auth/session";
import { countActiveSpecies } from "@/server/services/species";
import { getCommunityTotals } from "@/server/services/records";
import { ButtonLink } from "@/components/ui/button";

/** Species shown swimming in the hero. Purely decorative. */
const HERO_SPECIES = ["hecht", "bachforelle", "flussbarsch", "karpfen"] as const;

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);

  const [user, speciesCount, totals] = await Promise.all([
    getCurrentUser(),
    countActiveSpecies(),
    getCommunityTotals(),
  ]);

  const numberFormat = new Intl.NumberFormat(localeTags[locale]);
  const stats = [
    { value: speciesCount, label: dict.home.statsSpecies },
    { value: totals.catches, label: dict.home.statsCatches },
    { value: totals.anglers, label: dict.home.statsAnglers },
  ];

  const features = [
    { title: dict.home.features.logTitle, body: dict.home.features.logBody, icon: "book" },
    {
      title: dict.home.features.collectTitle,
      body: dict.home.features.collectBody,
      icon: "grid",
    },
    {
      title: dict.home.features.recordsTitle,
      body: dict.home.features.recordsBody,
      icon: "ruler",
    },
    {
      title: dict.home.features.communityTitle,
      body: dict.home.features.communityBody,
      icon: "trophy",
    },
  ] as const;

  return (
    <>
      {/* Hero */}
      <section className="cb-hatch relative overflow-hidden bg-navy-600 text-white">
        <div className="relative mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-28">
          <div className="animate-rise">
            <p className="text-[0.75rem] font-bold uppercase tracking-[0.14em] text-navy-200">
              {dict.home.eyebrow}
            </p>
            <h1 className="mt-4 text-balance text-[2.25rem] font-extrabold leading-[1.05] tracking-[-0.025em] sm:text-[3rem] lg:text-[3.5rem]">
              {dict.home.title}
            </h1>
            <p className="mt-5 max-w-xl text-pretty text-[1.0625rem] font-medium leading-relaxed text-navy-100/85">
              {dict.home.subtitle}
            </p>

            <div className="mt-9 flex flex-wrap gap-3">
              {user ? (
                <ButtonLink href={`/${locale}/dashboard`} size="lg" variant="secondary">
                  {dict.home.ctaDashboard}
                </ButtonLink>
              ) : (
                <ButtonLink href={`/${locale}/register`} size="lg" variant="secondary">
                  {dict.home.ctaPrimary}
                </ButtonLink>
              )}
              <ButtonLink
                href={`/${locale}/records`}
                size="lg"
                variant="ghost"
                className="border border-white/25 text-white hover:bg-white/10"
              >
                {dict.home.ctaSecondary}
              </ButtonLink>
            </div>

            <dl className="mt-12 flex flex-wrap gap-x-10 gap-y-4">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <dd className="text-[1.625rem] font-extrabold tabular-nums leading-none">
                    {numberFormat.format(stat.value)}
                  </dd>
                  <dt className="mt-1 text-[0.75rem] font-semibold text-navy-100/80">
                    {stat.label}
                  </dt>
                </div>
              ))}
            </dl>
          </div>

          {/* Stacked species plates, offset like specimens on a page */}
          <div aria-hidden="true" className="relative hidden lg:block">
            <div className="relative mx-auto h-[420px] w-full max-w-md">
              {HERO_SPECIES.map((slug, index) => (
                <div
                  key={slug}
                  className="absolute w-64 overflow-hidden rounded-2xl border border-white/15 bg-white/95 shadow-2xl"
                  style={{
                    left: `${(index % 2) * 38 + 4}%`,
                    top: `${index * 88}px`,
                    transform: `rotate(${index % 2 === 0 ? -3 : 2.5}deg)`,
                  }}
                >
                  <SpeciesImage
                    src={`/species/${slug}.svg`}
                    alt=""
                    className="h-auto w-full"
                    priority={index === 0}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <h2 className="text-balance text-3xl font-semibold text-ink sm:text-4xl">
          {dict.home.featuresTitle}
        </h2>

        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => (
            <li key={feature.title} className="cb-card p-6">
              <FeatureIcon name={feature.icon} />
              <h3 className="mt-4 text-lg font-semibold text-ink">
                {feature.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{feature.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Privacy */}
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="cb-card flex flex-col gap-6 bg-surface-tint p-8 sm:flex-row sm:items-center sm:p-10">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-navy-600 text-white">
            <svg
              viewBox="0 0 24 24"
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3 4.5 6v5.4c0 4.4 3 8.5 7.5 9.6 4.5-1.1 7.5-5.2 7.5-9.6V6L12 3Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </div>
          <div>
            <h2 className="text-xl font-semibold text-ink">
              {dict.home.privacyTitle}
            </h2>
            <p className="mt-2 max-w-3xl text-pretty leading-relaxed text-slate-700">
              {dict.home.privacyBody}
            </p>
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      {!user && (
        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="cb-hatch rounded-3xl bg-navy-600 px-8 py-12 text-center text-white sm:px-12">
            <h2 className="text-balance text-3xl font-semibold">
              {dict.home.title}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-pretty text-navy-100/85">
              {format(dict.dashboard.progressSubtitle, { caught: 0, total: speciesCount })}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <ButtonLink href={`/${locale}/register`} size="lg" variant="secondary">
                {dict.home.ctaPrimary}
              </ButtonLink>
              <ButtonLink
                href={`/${locale}/species`}
                size="lg"
                variant="ghost"
                className="border border-white/25 text-white hover:bg-white/10"
              >
                {dict.nav.species}
              </ButtonLink>
            </div>
          </div>
        </section>
      )}
    </>
  );
}

function FeatureIcon({ name }: { name: "book" | "grid" | "ruler" | "trophy" }) {
  const paths: Record<typeof name, string> = {
    book: "M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5V5.5ZM8 7.5h7M8 11h5",
    grid: "M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z",
    ruler: "M4 14 14 4l6 6L10 20 4 14Zm4 0 2 2m1-5 2 2m1-5 2 2",
    trophy: "M8 4h8v5a4 4 0 0 1-8 0V4Zm0 1H5v1a3 3 0 0 0 3 3m8-4h3v1a3 3 0 0 1-3 3m-4 4v3m-3 0h6",
  };

  return (
    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-tint text-navy-600">
      <svg
        viewBox="0 0 24 24"
        className="h-5.5 w-5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={paths[name]} />
      </svg>
    </div>
  );
}
