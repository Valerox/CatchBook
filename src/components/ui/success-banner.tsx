/**
 * Confirmation shown after a redirect (create, update, delete). The message is
 * chosen by a `?saved=` parameter rather than client state so it survives the
 * navigation and is present in the server-rendered HTML — which also means a
 * screen reader announces it on arrival.
 */
export function SuccessBanner({ message }: { message: string | null }) {
  if (!message) return null;

  return (
    <p
      role="status"
      className="mb-6 flex items-center gap-2 rounded-xl border border-line bg-surface-tint px-4 py-3 text-sm font-medium text-ink"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m5 12 5 5L19 7" />
      </svg>
      {message}
    </p>
  );
}
