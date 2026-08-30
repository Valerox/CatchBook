"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Hides the app chrome on the credential screens.
 *
 * The login and register pages are a full-bleed split panel that carries its own
 * wordmark, so the site header and footer would duplicate the branding and push
 * the form below the fold on a phone. The children are server-rendered and only
 * passed through here, so this stays a thin client boundary.
 */
export function ChromeOnly({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isCredentialScreen = /\/(login|register)\/?$/.test(pathname);
  return isCredentialScreen ? null : <>{children}</>;
}
