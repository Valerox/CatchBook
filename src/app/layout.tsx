import type { ReactNode } from "react";
import "./globals.css";

/**
 * The root layout only exists to satisfy Next.js. Language, metadata and chrome
 * are all decided by the `[locale]` layout, which knows which language it is
 * rendering; `<html lang>` is set there via the locale segment.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
