import Link from "next/link";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/types";
import { Logo } from "@/components/logo";

export interface AuthHeroStat {
  value: string;
  label: string;
}

/**
 * The split-screen frame from the login mockup: a navy panel carrying the
 * product promise and a few live numbers, beside the form itself.
 *
 * On a phone the panel becomes a short banner above the card, so the fields stay
 * within thumb reach instead of being pushed below a full-height hero.
 */
export function AuthShell({
  locale,
  dict,
  mode,
  stats,
  children,
}: {
  locale: Locale;
  dict: Dictionary;
  mode: "login" | "register";
  stats: AuthHeroStat[];
  children: ReactNode;
}) {
  const title = mode === "login" ? dict.auth.loginTitle : dict.auth.registerTitle;
  const subtitle = mode === "login" ? dict.auth.loginSubtitle : dict.auth.registerSubtitle;

  return (
    <div className="grid min-h-dvh grid-cols-1 lg:grid-cols-2">
      {/* Promise panel */}
      <section className="cb-hatch relative flex flex-col justify-between gap-10 bg-navy-600 px-6 py-10 text-white sm:px-10 lg:py-14">
        <div className="flex items-center gap-2.5 text-[1.1875rem] font-extrabold tracking-[-0.02em]">
          <Logo className="h-4 w-4 bg-white" />
          {dict.common.appName}
        </div>

        <div>
          <p className="text-[1.75rem] font-extrabold leading-[1.1] tracking-[-0.02em] sm:text-[2.5rem]">
            {dict.home.title}
          </p>
          <p className="mt-3 max-w-md text-[0.9375rem] font-medium leading-relaxed text-navy-100/85">
            {dict.home.subtitle}
          </p>

          <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4">
            {stats.map((stat) => (
              <div key={stat.label}>
                <dd className="text-[1.5rem] font-extrabold tabular-nums leading-none">
                  {stat.value}
                </dd>
                <dt className="mt-1 text-[0.75rem] font-semibold text-navy-100/80">
                  {stat.label}
                </dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Form panel */}
      <section className="flex flex-col justify-center bg-white px-6 py-10 sm:px-10 lg:py-14">
        <div className="mx-auto w-full max-w-sm">
          <h1 className="text-[1.75rem] font-extrabold tracking-[-0.02em] text-ink">
            {title}
          </h1>
          <p className="mt-2 text-[0.9375rem] font-medium text-slate-700">{subtitle}</p>

          {/* Segmented switch between the two modes, as on the mockup. */}
          <div
            role="tablist"
            aria-label={dict.nav.login}
            className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-line bg-surface-tint p-1"
          >
            <Link
              href={`/${locale}/login`}
              role="tab"
              aria-selected={mode === "login"}
              className={`rounded-[8px] py-2 text-center text-[0.875rem] font-bold transition ${
                mode === "login"
                  ? "bg-white text-navy-600 shadow-[var(--shadow-card)]"
                  : "text-slate-700 hover:text-navy-600"
              }`}
            >
              {dict.nav.login}
            </Link>
            <Link
              href={`/${locale}/register`}
              role="tab"
              aria-selected={mode === "register"}
              className={`rounded-[8px] py-2 text-center text-[0.875rem] font-bold transition ${
                mode === "register"
                  ? "bg-white text-navy-600 shadow-[var(--shadow-card)]"
                  : "text-slate-700 hover:text-navy-600"
              }`}
            >
              {dict.nav.register}
            </Link>
          </div>

          <div className="mt-6">{children}</div>
        </div>
      </section>
    </div>
  );
}
