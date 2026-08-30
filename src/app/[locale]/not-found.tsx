import Link from "next/link";
import { getDictionary } from "@/i18n";
import { defaultLocale } from "@/i18n/config";
import { buttonClass } from "@/components/ui/button";

/**
 * Rendered inside the locale layout, so the header, footer and language switcher
 * stay available. Next.js cannot pass params to a not-found boundary, so the copy
 * falls back to the default locale.
 */
export default function LocaleNotFound() {
  const dict = getDictionary(defaultLocale);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center sm:px-6">
      <p className="text-6xl font-semibold text-navy-200">404</p>
      <h1 className="mt-4 text-3xl font-semibold text-ink">
        {dict.errors.notFoundTitle}
      </h1>
      <p className="mt-2 text-slate-700">{dict.errors.notFoundBody}</p>
      <Link href={`/${defaultLocale}`} className={`${buttonClass("primary", "lg")} mt-8`}>
        {dict.errors.notFoundCta}
      </Link>
    </div>
  );
}
