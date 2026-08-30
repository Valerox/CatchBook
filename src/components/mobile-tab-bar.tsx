"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/types";

/**
 * The fixed bottom navigation from the mobile mockups, with the raised "+"
 * action in the middle.
 *
 * It only renders for signed-in anglers: the whole point of the centre button is
 * that logging a catch is one thumb-reach away while standing at the water, and
 * a signed-out visitor has nothing to log. Pages reserve space for it with the
 * `.cb-tabbar-gap` utility.
 */
export function MobileTabBar({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const pathname = usePathname();

  const items = [
    { href: `/${locale}`, label: dict.nav.start, icon: <HomeIcon />, exact: true },
    { href: `/${locale}/dashboard`, label: dict.nav.speciesShort, icon: <GridIcon /> },
    { href: `/${locale}/records`, label: dict.nav.records, icon: <TrophyIcon /> },
    { href: `/${locale}/profile`, label: dict.nav.profile, icon: <UserIcon /> },
  ];

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav
      aria-label={dict.nav.menu}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto grid max-w-md grid-cols-5 items-center px-2">
        {items.slice(0, 2).map((item) => (
          <TabItem key={item.href} {...item} active={isActive(item.href, item.exact)} />
        ))}

        {/* The centre column holds the raised action button. */}
        <li className="flex justify-center">
          <Link
            href={`/${locale}/catchbook/new`}
            aria-label={dict.nav.addCatch}
            className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-navy-600 text-white shadow-[var(--shadow-action)] transition active:translate-y-px"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
          </Link>
        </li>

        {items.slice(2).map((item) => (
          <TabItem key={item.href} {...item} active={isActive(item.href, item.exact)} />
        ))}
      </ul>
    </nav>
  );
}

function TabItem({
  href,
  label,
  icon,
  active,
}: {
  href: string;
  label: string;
  icon: ReactNode;
  active: boolean;
}) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={`flex flex-col items-center gap-1 rounded-[10px] py-2.5 text-[0.6875rem] font-semibold transition ${
          active ? "text-navy-600" : "text-slate-600"
        }`}
      >
        <span className="relative">
          {icon}
          {/* The small dot the mockups use to mark the current tab. */}
          {active && (
            <span
              aria-hidden="true"
              className="absolute -top-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-navy-600"
            />
          )}
        </span>
        {label}
      </Link>
    </li>
  );
}

const iconProps = {
  viewBox: "0 0 24 24",
  className: "h-5 w-5",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function HomeIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1v-8.5Z" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z" />
    </svg>
  );
}

function TrophyIcon() {
  return (
    <svg {...iconProps}>
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Zm0 1H5v1a3 3 0 0 0 3 3m8-4h3v1a3 3 0 0 1-3 3m-4 4v3m-3 0h6" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  );
}
