"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { localeNames, locales, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/types";

/**
 * Swaps the locale segment of the current URL, keeping the user on the same page
 * and preserving query parameters (so a species search survives the switch).
 * The choice is stored in a cookie that the middleware reads for un-prefixed
 * requests on later visits.
 */
export function LanguageSwitcher({
  locale,
  dict,
}: {
  locale: Locale;
  dict: Dictionary;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function switchTo(next: Locale) {
    if (next === locale) return;

    // One year, root path, Lax: a display preference, not a credential.
    document.cookie = `catchbook_locale=${next}; path=/; max-age=31536000; samesite=lax`;

    const segments = pathname.split("/");
    // segments[0] is "" because the path starts with "/".
    segments[1] = next;
    const query = searchParams.toString();
    const target = `${segments.join("/")}${query ? `?${query}` : ""}`;

    startTransition(() => {
      router.push(target);
      router.refresh();
    });
  }

  return (
    <div
      role="group"
      aria-label={dict.common.language}
      className="flex items-center rounded-lg border border-line bg-white p-0.5"
      data-pending={isPending ? "" : undefined}
    >
      {locales.map((candidate) => (
        <button
          key={candidate}
          type="button"
          onClick={() => switchTo(candidate)}
          aria-current={candidate === locale ? "true" : undefined}
          title={localeNames[candidate]}
          className={`rounded-md px-2 py-1 text-xs font-semibold uppercase tracking-wide transition ${
            candidate === locale
              ? "bg-navy-600 text-white"
              : "text-slate-700 hover:bg-surface-tint hover:text-ink"
          }`}
        >
          <span className="sr-only">{localeNames[candidate]}</span>
          <span aria-hidden="true">{candidate}</span>
        </button>
      ))}
    </div>
  );
}
