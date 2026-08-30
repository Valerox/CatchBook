import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/types";
import { Logo } from "@/components/logo";

export function SiteFooter({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <footer className="mt-20 border-t border-line bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-lg font-semibold text-ink">
              <Logo className="h-6 w-6 text-navy-600" />
              {dict.common.appName}
            </div>
            <p className="mt-1 text-sm text-slate-600">{dict.footer.tagline}</p>
          </div>

          <nav aria-label={dict.nav.menu}>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-700">
              <li>
                <Link href={`/${locale}/species`} className="hover:text-navy-600">
                  {dict.nav.species}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/records`} className="hover:text-navy-600">
                  {dict.nav.records}
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        <p className="mt-8 border-t border-line pt-6 text-xs leading-relaxed text-slate-600">
          {dict.footer.imageCredit} {dict.footer.rights}
        </p>
      </div>
    </footer>
  );
}
