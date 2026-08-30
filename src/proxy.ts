import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale, locales } from "@/i18n/config";

/**
 * Locale routing (Next.js "proxy" convention, formerly middleware).
 *
 * Every page lives under `/de/...` or `/en/...` so each language has its own
 * crawlable URL. A request without a locale prefix is redirected to the best
 * match: the user's saved preference first, then `Accept-Language`, then German.
 */

const LOCALE_COOKIE = "catchbook_locale";

/** Paths that must never be locale-prefixed. */
const EXCLUDED = ["/api", "/_next", "/uploads", "/species", "/favicon", "/robots.txt", "/sitemap.xml", "/icon", "/opengraph-image"];

function pickLocale(request: NextRequest): string {
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  if (isLocale(saved)) return saved;

  const header = request.headers.get("accept-language");
  if (header) {
    // "de-DE,de;q=0.9,en;q=0.8" -> ["de-de", "de", "en"]
    const preferred = header
      .split(",")
      .map((part) => {
        const [tag = "", q = "q=1"] = part.trim().split(";");
        return { tag: tag.toLowerCase(), q: Number.parseFloat(q.replace("q=", "")) || 0 };
      })
      .sort((a, b) => b.q - a.q);

    for (const { tag } of preferred) {
      const base = tag.split("-")[0];
      if (isLocale(base)) return base;
    }
  }

  return defaultLocale;
}

export default function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;

  if (EXCLUDED.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  const hasLocale = locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
  );
  if (hasLocale) return NextResponse.next();

  const locale = pickLocale(request);
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except static assets and files with an extension.
  matcher: ["/((?!api|_next/static|_next/image|uploads|species|.*\\.).*)"],
};
