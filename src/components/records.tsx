import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/types";
import type { Metric, RecordEntry } from "@/server/services/records";
import { formatDateShort, formatLength, formatWeight } from "@/lib/units";

/** Renders a stored integer value in the unit the metric is measured in. */
export function formatMetric(
  metric: Metric,
  value: number,
  locale: Locale,
  dict: Dictionary,
): string {
  return metric === "length"
    ? formatLength(value, locale, dict.units.cm)
    : formatWeight(value, locale, dict.units.kg);
}

/**
 * One community record: the biggest documented catch of a species for one metric.
 * Shows the angler's display name and nothing else about them.
 */
export function RecordCard({
  metric,
  entry,
  locale,
  dict,
}: {
  metric: Metric;
  entry: RecordEntry | undefined;
  locale: Locale;
  dict: Dictionary;
}) {
  const label = metric === "length" ? dict.records.lengthRecord : dict.records.weightRecord;

  return (
    <div className="rounded-xl border border-line bg-surface-sunken p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
        {label}
      </p>

      {entry ? (
        <>
          <p className="mt-1.5 text-2xl font-semibold text-ink">
            {formatMetric(metric, entry.value, locale, dict)}
          </p>
          <p className="mt-0.5 truncate text-sm font-medium text-slate-800">
            {entry.anglerName}
          </p>
          <p className="text-xs text-slate-600">
            {formatDateShort(entry.caughtAt, locale)}
          </p>
        </>
      ) : (
        <p className="mt-1.5 text-sm text-slate-600">{dict.records.noRecordYet}</p>
      )}
    </div>
  );
}

/** A community top-10 table for one species and metric. */
export function Leaderboard({
  metric,
  entries,
  locale,
  dict,
}: {
  metric: Metric;
  entries: RecordEntry[];
  locale: Locale;
  dict: Dictionary;
}) {
  const title = metric === "length" ? dict.records.top10Length : dict.records.top10Weight;
  const note = metric === "length" ? dict.records.onlyLengthNote : dict.records.onlyWeightNote;

  return (
    <section className="cb-card overflow-hidden">
      <h2 className="border-b border-line px-5 py-4 text-lg font-semibold text-ink">
        {title}
      </h2>

      {entries.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-slate-600">
          {dict.records.noRecordYet}
        </p>
      ) : (
        <ol className="divide-y divide-line">
          {entries.map((entry, index) => (
            <li
              key={entry.catchId}
              className="flex items-center gap-4 px-5 py-3 hover:bg-surface-sunken"
            >
              <span
                aria-label={`${dict.records.rank} ${index + 1}`}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${
                  index === 0
                    ? "bg-navy-600 text-white"
                    : index <= 2
                      ? "bg-navy-100 text-navy-600"
                      : "bg-surface-tint text-slate-700"
                }`}
              >
                {index + 1}
              </span>
              <span className="text-lg font-semibold tabular-nums text-ink">
                {formatMetric(metric, entry.value, locale, dict)}
              </span>
              <span className="ml-auto min-w-0 text-right">
                <span className="block truncate text-sm font-medium text-slate-800">
                  {entry.anglerName}
                </span>
                <span className="block text-xs text-slate-600">
                  {formatDateShort(entry.caughtAt, locale)}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}

      <p className="border-t border-line px-5 py-3 text-xs text-slate-600">{note}</p>
    </section>
  );
}
