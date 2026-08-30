import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SpeciesImage } from "@/components/species-image";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { listSpecies } from "@/server/services/species";
import { getAllCommunityRecords } from "@/server/services/records";
import { RecordCard } from "@/components/records";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = getDictionary(locale);
  return {
    title: dict.records.metaTitle,
    description: dict.records.metaDescription,
    alternates: { canonical: `/${locale}/records` },
    openGraph: {
      title: dict.records.metaTitle,
      description: dict.records.metaDescription,
      url: `/${locale}/records`,
    },
  };
}

export default async function RecordsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);

  const [species, records] = await Promise.all([
    listSpecies(locale),
    getAllCommunityRecords(),
  ]);

  const anyRecord = records.length.size > 0 || records.weight.size > 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
      <header>
        <h1 className="text-4xl font-semibold text-ink">
          {dict.records.title}
        </h1>
        <p className="mt-2 max-w-2xl text-pretty text-slate-700">{dict.records.subtitle}</p>
      </header>

      {!anyRecord ? (
        <EmptyState
          className="mt-10"
          title={dict.records.emptyTitle}
          body={dict.records.emptyBody}
          action={
            <ButtonLink href={`/${locale}/register`}>{dict.home.ctaPrimary}</ButtonLink>
          }
        />
      ) : (
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {species.map((item) => (
            <li key={item.id}>
              <article className="cb-card flex h-full flex-col overflow-hidden">
                <Link
                  href={`/${locale}/species/${item.slug}`}
                  className="group block focus-visible:outline-offset-4"
                >
                  <SpeciesImage
                    src={item.image}
                    alt={item.name}
                    className="aspect-[3/2] w-full bg-surface-tint object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                </Link>

                <div className="flex flex-1 flex-col p-5">
                  <h2 className="text-xl font-semibold text-ink">
                    <Link
                      href={`/${locale}/species/${item.slug}`}
                      className="hover:underline"
                    >
                      {item.name}
                    </Link>
                  </h2>
                  <p className="text-sm italic text-slate-600">{item.scientificName}</p>

                  <div className="mt-4 grid flex-1 gap-3">
                    <RecordCard
                      metric="length"
                      entry={records.length.get(item.id)}
                      locale={locale}
                      dict={dict}
                    />
                    <RecordCard
                      metric="weight"
                      entry={records.weight.get(item.id)}
                      locale={locale}
                      dict={dict}
                    />
                  </div>

                  <Link
                    href={`/${locale}/species/${item.slug}`}
                    className="mt-4 text-sm font-semibold text-navy-600 hover:underline"
                  >
                    {dict.records.top10Length} &amp; {dict.records.top10Weight}{" "}
                    <span aria-hidden="true">&rarr;</span>
                  </Link>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
