import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/types";
import type { OwnerCatchView } from "@/server/services/catches";
import { formatDate, formatLength, formatWeight } from "@/lib/units";
import { format } from "@/i18n";
import { photoThumbUrl } from "@/lib/photo-url";
import { SpeciesImage } from "@/components/species-image";

/**
 * A catch in the owner's own list. It shows the private fields (location, note)
 * because this component is only ever rendered for the owner — the public parts
 * of the app never receive an `OwnerCatchView`.
 */
export function CatchCard({
  entry,
  locale,
  dict,
}: {
  entry: OwnerCatchView;
  locale: Locale;
  dict: Dictionary;
}) {
  const cover = entry.photos[0];
  const speciesName = locale === "de" ? entry.species.nameDe : entry.species.nameEn;
  const extraPhotos = entry.photos.length - 1;

  return (
    <article className="cb-card group h-full overflow-hidden transition hover:shadow-[var(--shadow-card-hover)]">
      <Link
        href={`/${locale}/catchbook/${entry.id}`}
        className="flex h-full flex-col focus-visible:outline-offset-4"
        aria-label={`${speciesName} — ${formatDate(entry.caughtAt, locale)}`}
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-tint">
          {cover ? (
            <Image
              src={photoThumbUrl(cover.id)}
              alt=""
              fill
              unoptimized
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover transition duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            // Fall back to the species plate so a photoless catch still reads well.
            <SpeciesImage
              src={entry.species.image}
              alt=""
              fill
              sizes="(max-width: 640px) 100vw, 33vw"
              className="object-cover opacity-80"
            />
          )}

          {extraPhotos > 0 && (
            <span className="absolute bottom-2 right-2 rounded-lg bg-black/60 px-2 py-1 text-xs font-medium text-white backdrop-blur-sm">
              {format(dict.catchbook.morePhotos, { count: extraPhotos })}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col p-5">
          <h2 className="text-xl font-semibold text-ink">
            {speciesName}
          </h2>
          <p className="text-sm text-slate-600">{formatDate(entry.caughtAt, locale)}</p>

          {(entry.lengthMm !== null || entry.weightG !== null) && (
            <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm tabular-nums">
              {entry.lengthMm !== null && (
                <div className="flex gap-1.5">
                  <dt className="text-slate-600">{dict.catchDetail.length}</dt>
                  <dd className="font-semibold text-ink">
                    {formatLength(entry.lengthMm, locale, dict.units.cm)}
                  </dd>
                </div>
              )}
              {entry.weightG !== null && (
                <div className="flex gap-1.5">
                  <dt className="text-slate-600">{dict.catchDetail.weight}</dt>
                  <dd className="font-semibold text-ink">
                    {formatWeight(entry.weightG, locale, dict.units.kg)}
                  </dd>
                </div>
              )}
            </dl>
          )}

          {entry.location && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-slate-700">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 shrink-0 text-slate-600"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              <span className="truncate">{entry.location}</span>
              <span className="shrink-0 rounded bg-surface-tint px-1.5 py-0.5 text-[0.65rem] font-medium uppercase tracking-wide text-slate-600">
                {dict.catchDetail.privateBadge}
              </span>
            </p>
          )}

          {entry.privateNote && (
            <p className="mt-2 line-clamp-2 text-sm italic text-slate-600">
              {entry.privateNote}
            </p>
          )}
        </div>
      </Link>
    </article>
  );
}
