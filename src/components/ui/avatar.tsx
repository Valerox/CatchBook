import { initialsOf } from "@/lib/initials";

/**
 * The profile circle from the mockups. No uploads exist yet, so it renders the
 * angler's initials on the brand tint rather than a placeholder image.
 */
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = initialsOf(name);

  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      className="inline-flex select-none items-center justify-center rounded-full border border-navy-200 bg-navy-100 font-bold text-navy-600"
    >
      {initials}
    </span>
  );
}
