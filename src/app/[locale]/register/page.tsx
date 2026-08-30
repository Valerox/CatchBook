import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale, localeTags } from "@/i18n/config";
import { getCurrentUser } from "@/server/auth/session";
import { getHighlights } from "@/server/services/highlights";
import { formatLength } from "@/lib/units";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = getDictionary(locale);
  // Credential pages carry no SEO value and should not be indexed.
  return { title: dict.auth.registerTitle, robots: { index: false, follow: false } };
}

export default async function RegisterPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);

  if (await getCurrentUser()) {
    redirect(`/${locale}/dashboard`);
  }

  const highlights = await getHighlights(locale);
  const number = new Intl.NumberFormat(localeTags[locale]);

  const stats = [
    { value: number.format(highlights.speciesCount), label: dict.home.statsSpecies },
    { value: number.format(highlights.catchCount), label: dict.home.statsCatches },
    ...(highlights.topLength
      ? [
          {
            value: formatLength(highlights.topLength.mm, locale, dict.units.cm),
            label: `${dict.records.lengthRecord} · ${highlights.topLength.speciesName}`,
          },
        ]
      : []),
  ];

  return (
    <AuthShell locale={locale} dict={dict} mode="register" stats={stats}>
      <AuthForm mode="register" locale={locale} dict={dict} redirectTo={`/${locale}/dashboard`} />
    </AuthShell>
  );
}
