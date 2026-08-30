"use client";

import { useEffect } from "react";
import { getDictionary } from "@/i18n";
import { defaultLocale } from "@/i18n/config";
import { Button } from "@/components/ui/button";

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const dict = getDictionary(defaultLocale);

  useEffect(() => {
    // The digest is the only safe handle on the server-side stack.
    console.error("Page error:", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center sm:px-6">
      <h1 className="text-3xl font-semibold text-ink">
        {dict.errors.errorTitle}
      </h1>
      <p className="mt-2 text-slate-700">{dict.errors.errorBody}</p>
      <Button size="lg" className="mt-8" onClick={reset}>
        {dict.common.retry}
      </Button>
    </div>
  );
}
