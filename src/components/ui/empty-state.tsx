import type { ReactNode } from "react";

/**
 * The shared empty state. Every list in the app uses it so "nothing here yet"
 * always looks deliberate rather than broken.
 */
export function EmptyState({
  title,
  body,
  action,
  className = "",
}: {
  title: string;
  body?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`cb-card flex flex-col items-center px-6 py-14 text-center ${className}`}
    >
      <div
        aria-hidden="true"
        className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-tint text-navy-500"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-7 w-7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 11.5c0 2.5-3.4 4.5-7.5 4.5-2 0-3.8-.5-5.1-1.3L4 16l1.2-3.2c-.4-.6-.7-1.4-.7-2.3C4.5 8 7.9 6 12 6s8 2 8 5.5Z" />
          <path d="m20 11.5 2.5-2v4l-2.5-2Z" />
          <circle cx="9" cy="10.5" r=".6" fill="currentColor" />
        </svg>
      </div>
      <h2 className="mt-5 text-xl font-semibold text-ink">{title}</h2>
      {body && <p className="mt-2 max-w-md text-pretty text-slate-700">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
