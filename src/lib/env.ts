/**
 * Central runtime configuration. Everything the deployment can tune lives here so
 * a Raspberry Pi install only has to edit `.env`.
 */

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function int(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    throw new Error(`Environment variable ${name} must be a positive integer`);
  }
  return parsed;
}

export const env = {
  isProduction: process.env.NODE_ENV === "production",
  databaseUrl: required("DATABASE_URL", "file:./prisma/dev.db"),

  /** Where uploaded photos are written. Swap for a mounted volume or another path. */
  uploadDir: required("UPLOAD_DIR", "./data/uploads"),

  sessionCookieName: required("SESSION_COOKIE_NAME", "catchbook_session"),
  sessionDurationDays: int("SESSION_DURATION_DAYS", 30),

  /** Per-file upload ceiling. */
  maxUploadBytes: int("MAX_UPLOAD_BYTES", 8 * 1024 * 1024),
  maxPhotosPerCatch: int("MAX_PHOTOS_PER_CATCH", 8),

  /** Longest edge of the stored display image / thumbnail, in pixels. */
  imageMaxEdge: int("IMAGE_MAX_EDGE", 1600),
  thumbMaxEdge: int("THUMB_MAX_EDGE", 480),

  /** Absolute origin, used for canonical URLs and Open Graph tags. */
  siteUrl: process.env.SITE_URL ?? "http://localhost:3000",
} as const;
