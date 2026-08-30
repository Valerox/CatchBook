import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { listSpeciesSlugs } from "@/server/services/species";
import { env } from "@/lib/env";

/**
 * Only the public, indexable pages appear here. Dashboards, the catchbook and
 * individual catches are private and are additionally marked `noindex`.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const slugs = await listSpeciesSlugs();
  const base = env.siteUrl.replace(/\/$/, "");

  const staticPaths = ["", "/species", "/records"];

  return locales.flatMap((locale) => [
    ...staticPaths.map((path) => ({
      url: `${base}/${locale}${path}`,
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.8,
    })),
    ...slugs.map((slug) => ({
      url: `${base}/${locale}/species/${slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ]);
}
