import Link from "next/link";
import { getDictionary } from "@/i18n";
import { defaultLocale } from "@/i18n/config";
import "./globals.css";

/**
 * Root-level 404. The root layout is a pass-through for locale routing, so this
 * page has to supply its own document shell.
 */
export default function RootNotFound() {
  const dict = getDictionary(defaultLocale);

  return (
    <html lang={defaultLocale}>
      <body className="flex min-h-dvh items-center justify-center bg-surface-sunken p-6 text-center antialiased">
        <div>
          <p className="text-6xl font-semibold text-navy-200">404</p>
          <h1 className="mt-4 text-3xl font-semibold text-ink">
            {dict.errors.notFoundTitle}
          </h1>
          <p className="mt-2 text-slate-700">{dict.errors.notFoundBody}</p>
          <Link
            href={`/${defaultLocale}`}
            className="mt-8 inline-flex h-12 items-center rounded-xl bg-navy-600 px-6 font-semibold text-white hover:bg-navy-700"
          >
            {dict.errors.notFoundCta}
          </Link>
        </div>
      </body>
    </html>
  );
}
