import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getDictionary } from "@/i18n";
import { isLocale, localeTags, locales } from "@/i18n/config";
import { getCurrentUser } from "@/server/auth/session";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { ChromeOnly } from "@/components/route-chrome";
import { env } from "@/lib/env";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = getDictionary(locale);

  return {
    metadataBase: new URL(env.siteUrl),
    title: {
      default: dict.home.metaTitle,
      // Every page supplies its own name; the brand is appended once, here.
      template: `%s · ${dict.common.appName}`,
    },
    description: dict.home.metaDescription,
    applicationName: dict.common.appName,
    alternates: {
      canonical: `/${locale}`,
      languages: Object.fromEntries(
        locales.map((candidate) => [localeTags[candidate], `/${candidate}`]),
      ),
    },
    openGraph: {
      type: "website",
      siteName: dict.common.appName,
      locale: localeTags[locale],
      title: dict.home.metaTitle,
      description: dict.home.metaDescription,
      url: `/${locale}`,
    },
    twitter: {
      card: "summary_large_image",
      title: dict.home.metaTitle,
      description: dict.home.metaDescription,
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dict = getDictionary(locale);
  const user = await getCurrentUser();

  return (
    <html lang={locale}>
      <body className="min-h-dvh antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-navy-700 focus:px-4 focus:py-2 focus:text-white"
        >
          {dict.common.skipToContent}
        </a>

        <div className="flex min-h-dvh flex-col">
          <ChromeOnly>
            <SiteHeader
              locale={locale}
              dict={dict}
              user={user ? { displayName: user.displayName } : null}
            />
          </ChromeOnly>
          {/* `cb-tabbar-gap` reserves room for the fixed mobile tab bar below. */}
          <main id="main" className={`flex-1 ${user ? "cb-tabbar-gap" : ""}`}>
            {children}
          </main>
          <ChromeOnly>
            <SiteFooter locale={locale} dict={dict} />
          </ChromeOnly>
        </div>

        {user && <MobileTabBar locale={locale} dict={dict} />}
      </body>
    </html>
  );
}
