/**
 * URLs for catch photos.
 *
 * The address is the photo's id, not its storage key: the route can then check
 * ownership with a primary-key lookup, and the on-disk layout stays an internal
 * detail that can change without breaking saved links.
 */
export function photoUrl(photoId: string): string {
  return `/uploads/${photoId}`;
}

export function photoThumbUrl(photoId: string): string {
  return `/uploads/${photoId}/thumb`;
}
