"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/types";
import { Button } from "@/components/ui/button";

/**
 * Deleting a catch is irreversible and also rewrites the angler's records, so it
 * always goes through a confirmation. A native `<dialog>` gives focus trapping,
 * Escape-to-close and the top layer without a modal library.
 */
export function DeleteCatchButton({
  catchId,
  locale,
  dict,
}: {
  catchId: string;
  locale: Locale;
  dict: Dictionary;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep the element's open state in sync if the dialog is dismissed natively.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClose = () => setError(null);
    dialog.addEventListener("close", onClose);
    return () => dialog.removeEventListener("close", onClose);
  }, []);

  async function onConfirm() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/catches/${catchId}`, { method: "DELETE" });
      if (!response.ok) {
        setError(dict.common.genericError);
        setPending(false);
        return;
      }
      dialogRef.current?.close();
      router.push(`/${locale}/catchbook?saved=deleted`);
      router.refresh();
    } catch {
      setError(dict.common.genericError);
      setPending(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        onClick={() => dialogRef.current?.showModal()}
        className="text-[#b3261e] hover:border-[#e8b4b0] hover:bg-[#fdf2f1]"
      >
        {dict.common.delete}
      </Button>

      <dialog
        ref={dialogRef}
        aria-labelledby="delete-title"
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-line p-0 shadow-xl backdrop:bg-black/40 backdrop:backdrop-blur-sm"
      >
        <div className="p-6">
          <h2 id="delete-title" className="text-xl font-semibold text-ink">
            {dict.catchbook.deleteTitle}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            {dict.catchbook.deleteBody}
          </p>

          {error && (
            <p role="alert" className="cb-error">
              {error}
            </p>
          )}

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => dialogRef.current?.close()}
            >
              {dict.common.cancel}
            </Button>
            <Button type="button" variant="danger" disabled={pending} onClick={onConfirm}>
              {pending ? dict.common.deleting : dict.catchbook.deleteConfirm}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
