"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/types";
import { LanguageSwitcher } from "@/components/language-switcher";
import { buttonClass } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { Avatar } from "@/components/ui/avatar";

interface SiteHeaderProps {
  locale: Locale;
  dict: Dictionary;
  user: { displayName: string } | null;
}

/**
 * The top bar from the desktop mockups: wordmark, a pill-style nav, then the
 * language switch, the primary "+ Fang" action and the profile avatar.
 *
 * On phones the primary navigation is the fixed tab bar at the bottom of the
 * screen (see `MobileTabBar`), so this bar collapses to the wordmark plus the
 * language switch — and, for signed-out visitors, the two auth actions.
 */
export function SiteHeader({ locale, dict, user }: SiteHeaderProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const links = user
    ? [
        { href: `/${locale}/dashboard`, label: dict.nav.species },
        { href: `/${locale}/records`, label: dict.nav.records },
        { href: `/${locale}/catchbook`, label: dict.nav.catchbook },
      ]
    : [
        { href: `/${locale}/species`, label: dict.nav.species },
        { href: `/${locale}/records`, label: dict.nav.records },
      ];

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link
          href={user ? `/${locale}/dashboard` : `/${locale}`}
          className="flex items-center gap-2.5 text-[1.1875rem] font-extrabold tracking-[-0.02em] text-ink"
        >
          <Logo className="h-4 w-4" />
          {dict.common.appName}
        </Link>

        <nav aria-label={dict.nav.menu} className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={`rounded-[10px] px-3.5 py-2 text-[0.875rem] font-semibold transition ${
                isActive(link.href)
                  ? "bg-surface-tint text-navy-600"
                  : "text-slate-800 hover:bg-surface-tint hover:text-navy-600"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2.5">
          <LanguageSwitcher locale={locale} dict={dict} />

          {user ? (
            /* On phones these two are covered by the bottom tab bar and its
               centre action. The wrapper does the hiding rather than the
               elements themselves: `hidden` and `inline-flex` set the same
               property, so relying on their order in one class list is fragile. */
            <div className="hidden items-center gap-2.5 md:flex">
              <Link
                href={`/${locale}/catchbook/new`}
                className={buttonClass("primary", "sm")}
              >
                + {dict.nav.catchShort}
              </Link>
              <Link
                href={`/${locale}/profile`}
                aria-label={dict.nav.profile}
                className="rounded-full"
              >
                <Avatar name={user.displayName} />
              </Link>
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link href={`/${locale}/login`} className={buttonClass("ghost", "sm")}>
                {dict.nav.login}
              </Link>
              <Link href={`/${locale}/register`} className={buttonClass("primary", "sm")}>
                {dict.nav.register}
              </Link>
            </div>
          )}

          {/* Signed-out visitors have no bottom tab bar, so they get a menu here. */}
          {!user && (
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={dict.nav.menu}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-ink hover:bg-surface-tint md:hidden"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          )}
        </div>
      </div>

      {!user && menuOpen && (
        <div id="mobile-menu" className="border-t border-line bg-white md:hidden">
          <nav aria-label={dict.nav.menu} className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
            <ul className="flex flex-col gap-1">
              {links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={isActive(link.href) ? "page" : undefined}
                    className={`block rounded-[10px] px-3 py-2.5 text-[0.9375rem] font-semibold ${
                      isActive(link.href)
                        ? "bg-surface-tint text-navy-600"
                        : "text-slate-800 hover:bg-surface-tint"
                    }`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>

            <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
              <Link href={`/${locale}/register`} className={buttonClass("primary", "md")}>
                {dict.nav.register}
              </Link>
              <Link href={`/${locale}/login`} className={buttonClass("secondary", "md")}>
                {dict.nav.login}
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
