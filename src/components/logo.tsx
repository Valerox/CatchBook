/**
 * The Catchbook mark from the mockups: a single rounded navy square set against
 * the wordmark. Deliberately minimal — it stays legible at 16px in the header
 * and beside the tab bar.
 */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 rounded-[5px] bg-navy-600 ${className}`}
    />
  );
}
