import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { format, getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { requirePageUser } from "@/server/auth/guard";
import { listUserCatches } from "@/server/services/catches";
import { CatchCard } from "@/components/catch-card";
import { EmptyState } from "@/components/ui/empty-state";
import { SuccessBanner } from "@/components/ui/success-banner";
import { ButtonLink } from "@/components/ui/button";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = getDictionary(locale);
  return { title: dict.catchbook.metaTitle, robots: { index: false, follow: false } };
}

export default async function CatchbookPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { locale } = await params;
  const { saved } = await searchParams;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);
  const user = await requirePageUser(locale);

  const catches = await listUserCatches(user.id);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
      <SuccessBanner message={saved === "deleted" ? dict.catchbook.deleted : null} />

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold text-ink">
            {dict.catchbook.title}
          </h1>
          <p className="mt-2 text-slate-700">{dict.catchbook.subtitle}</p>
        </div>
        <ButtonLink href={`/${locale}/catchbook/new`} size="lg">
          {dict.nav.addCatch}
        </ButtonLink>
      </header>

      {catches.length === 0 ? (
        <EmptyState
          className="mt-10"
          title={dict.catchbook.emptyTitle}
          body={dict.catchbook.emptyBody}
          action={
            <ButtonLink href={`/${locale}/catchbook/new`} size="lg">
              {dict.nav.addCatch}
            </ButtonLink>
          }
        />
      ) : (
        <>
          <p className="mt-8 text-sm text-slate-600">
            {catches.length === 1
              ? dict.catchbook.countLabelOne
              : format(dict.catchbook.countLabel, { count: catches.length })}
          </p>

          <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {catches.map((entry) => (
              <li key={entry.id}>
                <CatchCard entry={entry} locale={locale} dict={dict} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
