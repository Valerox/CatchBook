/**
 * Initials for the profile avatar: the first letter of the first two words.
 *
 * Punctuation is skipped, so a labelled demo account like "[Demo] Max" reads as
 * "DM" rather than "[M". Falls back to "?" for a name with no letters or digits
 * at all, which validation should already prevent.
 */
export function initialsOf(name: string): string {
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? [];
  return (
    words
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}
