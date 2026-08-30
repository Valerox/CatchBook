"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/types";
import type { FieldErrors } from "@/lib/validation";
import { formatBytes, lengthInputValue, toDateInputValue, weightInputValue } from "@/lib/units";
import { photoThumbUrl } from "@/lib/photo-url";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";

export interface SpeciesOption {
  id: string;
  name: string;
}

export interface ExistingPhoto {
  id: string;
  sortOrder: number;
}

export interface CatchFormInitial {
  id: string;
  speciesId: string;
  caughtAt: string;
  lengthMm: number | null;
  weightG: number | null;
  location: string | null;
  privateNote: string | null;
  photos: ExistingPhoto[];
}

interface CatchFormProps {
  locale: Locale;
  dict: Dictionary;
  species: SpeciesOption[];
  maxUploadBytes: number;
  maxPhotos: number;
  /** Present when editing an existing catch. */
  initial?: CatchFormInitial;
}

/**
 * One item in the photo strip. Existing photos live in the database; staged ones
 * are local files that have not been uploaded yet. Both are ordered in a single
 * list so the user can interleave them freely before saving.
 */
type PhotoItem =
  | { kind: "existing"; id: string }
  | { kind: "staged"; key: string; file: File; previewUrl: string };

export function CatchForm({
  locale,
  dict,
  species,
  maxUploadBytes,
  maxPhotos,
  initial,
}: CatchFormProps) {
  const router = useRouter();
  const isEdit = initial !== undefined;

  const [photos, setPhotos] = useState<PhotoItem[]>(
    () => initial?.photos.map((photo) => ({ kind: "existing" as const, id: photo.id })) ?? [],
  );
  const [removedPhotoIds, setRemovedPhotoIds] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Object URLs must be released or the page leaks memory as photos are swapped.
  useEffect(() => {
    return () => {
      for (const photo of photos) {
        if (photo.kind === "staged") URL.revokeObjectURL(photo.previewUrl);
      }
    };
    // Intentionally only on unmount: individual revokes happen in `removePhoto`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function message(code: string | undefined): string | null {
    if (!code) return null;
    const validation = dict.validation as Record<string, string | undefined>;
    const errors = dict.errors as Record<string, string | undefined>;
    return validation[code] ?? errors[code] ?? dict.common.genericError;
  }

  function onFilesSelected(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;

    const incoming = Array.from(fileList);
    const room = maxPhotos - photos.length;
    if (room <= 0) {
      setFieldErrors((current) => ({ ...current, photos: ["tooManyPhotos"] }));
      return;
    }

    const accepted: PhotoItem[] = [];
    for (const file of incoming.slice(0, room)) {
      if (file.size > maxUploadBytes) {
        setFieldErrors((current) => ({ ...current, photos: ["fileTooLarge"] }));
        continue;
      }
      accepted.push({
        kind: "staged",
        key: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (incoming.length > room) {
      setFieldErrors((current) => ({ ...current, photos: ["tooManyPhotos"] }));
    }
    setPhotos((current) => [...current, ...accepted]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removePhoto(index: number) {
    setPhotos((current) => {
      const target = current[index];
      if (!target) return current;
      if (target.kind === "staged") {
        URL.revokeObjectURL(target.previewUrl);
      } else {
        setRemovedPhotoIds((ids) => [...ids, target.id]);
      }
      return current.filter((_, i) => i !== index);
    });
  }

  function movePhoto(index: number, direction: -1 | 1) {
    setPhotos((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      const [moved] = next.splice(index, 1);
      if (moved) next.splice(target, 0, moved);
      return next;
    });
  }

  function makeCover(index: number) {
    setPhotos((current) => {
      if (index === 0 || index >= current.length) return current;
      const next = [...current];
      const [moved] = next.splice(index, 1);
      if (moved) next.unshift(moved);
      return next;
    });
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setFormError(null);
    setFieldErrors({});
    setStatus(null);

    const form = new FormData(event.currentTarget);
    const payload = {
      speciesId: form.get("speciesId"),
      date: form.get("date"),
      lengthCm: form.get("lengthCm"),
      weightKg: form.get("weightKg"),
      location: form.get("location"),
      privateNote: form.get("privateNote"),
    };

    try {
      // 1. Create or update the catch itself.
      const response = await fetch(
        isEdit ? `/api/catches/${initial.id}` : "/api/catches",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
          fieldErrors?: FieldErrors;
        };
        if (body.fieldErrors) setFieldErrors(body.fieldErrors);
        setFormError(body.error ?? (body.fieldErrors ? null : "genericError"));
        setPending(false);
        return;
      }

      const catchId = isEdit
        ? initial.id
        : ((await response.json()) as { id: string }).id;

      // 2. Remove photos the user deleted while editing.
      for (const photoId of removedPhotoIds) {
        await fetch(`/api/photos/${photoId}`, { method: "DELETE" });
      }

      // 3. Upload newly staged photos, in the order they appear in the strip.
      const staged = photos.filter(
        (photo): photo is Extract<PhotoItem, { kind: "staged" }> => photo.kind === "staged",
      );
      let uploadedIds: string[] = [];
      if (staged.length > 0) {
        setStatus("uploading");
        const uploadForm = new FormData();
        for (const photo of staged) uploadForm.append("photos", photo.file);

        const uploadResponse = await fetch(`/api/catches/${catchId}/photos`, {
          method: "POST",
          body: uploadForm,
        });

        if (!uploadResponse.ok) {
          const body = (await uploadResponse.json().catch(() => ({}))) as {
            error?: string;
            fieldErrors?: FieldErrors;
          };
          if (body.fieldErrors) setFieldErrors(body.fieldErrors);
          setFormError(body.error ?? (body.fieldErrors ? null : "genericError"));
          setPending(false);
          setStatus(null);
          // The catch itself saved; send the user to it rather than losing it.
          router.push(`/${locale}/catchbook/${catchId}`);
          router.refresh();
          return;
        }

        const body = (await uploadResponse.json()) as { photos: { id: string }[] };
        uploadedIds = body.photos.map((photo) => photo.id);
      }

      // 4. Apply the chosen order (index 0 is the cover image).
      let stagedCursor = 0;
      const orderedIds = photos.map((photo) =>
        photo.kind === "existing" ? photo.id : (uploadedIds[stagedCursor++] ?? ""),
      );
      if (orderedIds.length > 1 && orderedIds.every((id) => id !== "")) {
        await fetch(`/api/catches/${catchId}/photos/order`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ photoIds: orderedIds }),
        });
      }

      // The outcome travels in the URL so the confirmation survives the
      // navigation and is server-rendered on the page the user lands on.
      router.push(
        `/${locale}/catchbook/${catchId}?saved=${isEdit ? "updated" : "created"}`,
      );
      router.refresh();
    } catch {
      setFormError("genericError");
      setPending(false);
      setStatus(null);
    }
  }

  const photoError = message(fieldErrors.photos?.[0]);
  const today = toDateInputValue(new Date());

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-[#f0c9c6] bg-[#fdf2f1] px-4 py-3 text-sm text-[#8f1e18]"
        >
          {message(formError)}
        </div>
      )}

      {/* Species and date are the only required fields — everything else can wait. */}
      <div>
        <label htmlFor="speciesId" className="cb-label">
          {dict.catchForm.species}
        </label>
        <select
          id="speciesId"
          name="speciesId"
          required
          defaultValue={initial?.speciesId ?? ""}
          aria-invalid={fieldErrors.speciesId ? "true" : undefined}
          className="cb-field"
        >
          <option value="" disabled>
            {dict.catchForm.speciesPlaceholder}
          </option>
          {species.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <FieldError message={message(fieldErrors.speciesId?.[0])} />
      </div>

      <div>
        <label htmlFor="date" className="cb-label">
          {dict.catchForm.date}
        </label>
        <input
          id="date"
          name="date"
          type="date"
          required
          max={today}
          defaultValue={initial?.caughtAt ?? today}
          aria-invalid={fieldErrors.date ? "true" : undefined}
          className="cb-field"
        />
        <FieldError message={message(fieldErrors.date?.[0])} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="lengthCm" className="cb-label">
            {dict.catchForm.length}{" "}
            <span className="font-normal text-slate-600">— {dict.common.optional}</span>
          </label>
          {/*
            `type="text"` with `inputMode="decimal"`, not `type="number"`.
            A number input only accepts the decimal separator of the *browser's*
            locale, so a German angler on an English-locale phone cannot type
            "9,7" at all. Text plus a decimal keypad accepts both separators and
            still brings up the numeric keyboard; the server parses either.
          */}
          <div className="relative">
            <input
              id="lengthCm"
              name="lengthCm"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              pattern="[0-9]+([.,][0-9]+)?"
              defaultValue={lengthInputValue(initial?.lengthMm ?? null)}
              aria-invalid={fieldErrors.lengthCm ? "true" : undefined}
              className="cb-field pr-12"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[0.8125rem] font-semibold text-slate-600"
            >
              {dict.units.cm}
            </span>
          </div>
          <FieldError message={message(fieldErrors.lengthCm?.[0])} />
        </div>

        <div>
          <label htmlFor="weightKg" className="cb-label">
            {dict.catchForm.weight}{" "}
            <span className="font-normal text-slate-600">— {dict.common.optional}</span>
          </label>
          <div className="relative">
            <input
              id="weightKg"
              name="weightKg"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              pattern="[0-9]+([.,][0-9]+)?"
              defaultValue={weightInputValue(initial?.weightG ?? null)}
              aria-invalid={fieldErrors.weightKg ? "true" : undefined}
              className="cb-field pr-12"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[0.8125rem] font-semibold text-slate-600"
            >
              {dict.units.kg}
            </span>
          </div>
          <FieldError message={message(fieldErrors.weightKg?.[0])} />
        </div>
      </div>

      <div>
        <label htmlFor="location" className="cb-label">
          {dict.catchForm.location}{" "}
          <span className="font-normal text-slate-600">— {dict.common.optional}</span>
        </label>
        <input
          id="location"
          name="location"
          type="text"
          maxLength={200}
          defaultValue={initial?.location ?? ""}
          placeholder={dict.catchForm.locationPlaceholder}
          aria-describedby="location-hint"
          className="cb-field"
        />
        <FieldError message={message(fieldErrors.location?.[0])} />
        <p id="location-hint" className="cb-hint">
          {dict.catchForm.locationHint}
        </p>
      </div>

      <div>
        <label htmlFor="privateNote" className="cb-label">
          {dict.catchForm.note}{" "}
          <span className="font-normal text-slate-600">— {dict.common.optional}</span>
        </label>
        <textarea
          id="privateNote"
          name="privateNote"
          rows={3}
          maxLength={2000}
          defaultValue={initial?.privateNote ?? ""}
          placeholder={dict.catchForm.notePlaceholder}
          aria-describedby="note-hint"
          className="cb-field resize-y"
        />
        <FieldError message={message(fieldErrors.privateNote?.[0])} />
        <p id="note-hint" className="cb-hint">
          {dict.catchForm.noteHint}
        </p>
      </div>

      {/* Photos */}
      <fieldset>
        <legend className="cb-label">{dict.catchForm.photos}</legend>

        {photos.length > 0 && (
          <ul className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {photos.map((photo, index) => (
              <li
                key={photo.kind === "existing" ? photo.id : photo.key}
                className="group relative overflow-hidden rounded-xl border border-line bg-surface-tint"
              >
                {photo.kind === "existing" ? (
                  <Image
                    src={photoThumbUrl(photo.id)}
                    alt=""
                    width={240}
                    height={240}
                    unoptimized
                    className="aspect-square w-full object-cover"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photo.previewUrl}
                    alt=""
                    className="aspect-square w-full object-cover"
                  />
                )}

                {index === 0 && (
                  <span className="absolute left-1.5 top-1.5 rounded-md bg-navy-700/90 px-1.5 py-0.5 text-[0.65rem] font-semibold text-white">
                    {dict.catchForm.coverBadge}
                  </span>
                )}

                <div className="absolute inset-x-0 bottom-0 flex justify-between gap-0.5 bg-gradient-to-t from-black/65 to-transparent p-1">
                  <button
                    type="button"
                    onClick={() => movePhoto(index, -1)}
                    disabled={index === 0}
                    aria-label={dict.catchForm.movePhotoUp}
                    className="rounded p-1 text-white/90 hover:bg-white/20 disabled:opacity-30"
                  >
                    <span aria-hidden="true">&larr;</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => makeCover(index)}
                    disabled={index === 0}
                    aria-label={dict.catchForm.makeCover}
                    title={dict.catchForm.makeCover}
                    className="rounded p-1 text-white/90 hover:bg-white/20 disabled:opacity-30"
                  >
                    <span aria-hidden="true">&#9733;</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removePhoto(index)}
                    aria-label={dict.catchForm.removePhoto}
                    className="rounded p-1 text-white/90 hover:bg-white/20"
                  >
                    <span aria-hidden="true">&times;</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => movePhoto(index, 1)}
                    disabled={index === photos.length - 1}
                    aria-label={dict.catchForm.movePhotoDown}
                    className="rounded p-1 text-white/90 hover:bg-white/20 disabled:opacity-30"
                  >
                    <span aria-hidden="true">&rarr;</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/*
          `accept="image/*"` (without `capture`) lets a phone offer both the camera
          and the gallery, which is what an angler at the water actually wants.
        */}
        <input
          ref={fileInputRef}
          id="photos"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(event) => onFilesSelected(event.target.files)}
          className="block w-full cursor-pointer rounded-xl border-2 border-dashed border-line bg-surface-soft px-3 py-4 text-[0.875rem] font-medium text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-navy-600 file:px-3 file:py-1.5 file:text-[0.8125rem] file:font-bold file:text-white hover:border-navy-300 hover:bg-surface-tint"
        />
        <FieldError message={photoError} />
        <p className="cb-hint">
          {dict.catchForm.photosHint.replace(
            "{size}",
            formatBytes(maxUploadBytes, locale, dict.units.mb),
          )}
        </p>
      </fieldset>

      <div className="flex flex-col gap-3 border-t border-line pt-6 sm:flex-row-reverse">
        <Button type="submit" size="lg" disabled={pending} className="sm:min-w-40">
          {pending
            ? status === "uploading"
              ? dict.catchForm.uploading
              : dict.common.saving
            : dict.common.save}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          disabled={pending}
          onClick={() => router.back()}
        >
          {dict.common.cancel}
        </Button>
      </div>
    </form>
  );
}
