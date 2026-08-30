"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/i18n/types";
import { format } from "@/i18n";
import { photoThumbUrl, photoUrl } from "@/lib/photo-url";

export interface GalleryPhoto {
  id: string;
  width: number;
  height: number;
}

/**
 * The catch photo gallery.
 *
 * The slides are a horizontally scroll-snapped list, so on a phone the native
 * swipe gesture does the work and the whole thing keeps functioning if the
 * JavaScript never arrives. The arrows and thumbnails drive the same scroll
 * container rather than a separate state machine, so they cannot disagree.
 */
export function PhotoGallery({
  photos,
  alt,
  dict,
}: {
  photos: GalleryPhoto[];
  alt: string;
  dict: Dictionary;
}) {
  const scrollerRef = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);

  const scrollTo = useCallback((index: number) => {
    const scroller = scrollerRef.current;
    const target = scroller?.children[index];
    if (!scroller || !(target instanceof HTMLElement)) return;
    scroller.scrollTo({ left: target.offsetLeft - scroller.offsetLeft, behavior: "smooth" });
  }, []);

  // Track the slide nearest the centre so the counter and thumbnails follow a
  // native swipe as well as a button press.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const centre = scroller.scrollLeft + scroller.clientWidth / 2;
        let nearest = 0;
        let best = Number.POSITIVE_INFINITY;
        Array.from(scroller.children).forEach((child, index) => {
          if (!(child instanceof HTMLElement)) return;
          const childCentre = child.offsetLeft - scroller.offsetLeft + child.clientWidth / 2;
          const distance = Math.abs(childCentre - centre);
          if (distance < best) {
            best = distance;
            nearest = index;
          }
        });
        setActive(nearest);
      });
    };

    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      scroller.removeEventListener("scroll", onScroll);
    };
  }, []);

  if (photos.length === 0) return null;

  const first = photos[0];
  const aspect = first && first.width > 0 ? `${first.width} / ${first.height}` : "4 / 3";

  return (
    <div className="relative">
      <ul
        ref={scrollerRef}
        // `tabIndex` makes the scroller keyboard-scrollable in every browser.
        tabIndex={0}
        aria-label={dict.catchForm.photos}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto rounded-2xl scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {photos.map((photo, index) => (
          <li
            key={photo.id}
            className="w-full shrink-0 snap-center overflow-hidden rounded-2xl bg-surface-tint"
          >
            <Image
              src={photoUrl(photo.id)}
              alt={
                photos.length === 1
                  ? alt
                  : `${alt} — ${format(dict.catchDetail.photoOf, {
                      index: index + 1,
                      total: photos.length,
                    })}`
              }
              width={photo.width}
              height={photo.height}
              unoptimized
              priority={index === 0}
              className="h-auto w-full object-contain"
              style={{ aspectRatio: aspect }}
            />
          </li>
        ))}
      </ul>

      {photos.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => scrollTo(Math.max(0, active - 1))}
            disabled={active === 0}
            aria-label={dict.catchDetail.previousPhoto}
            className="absolute left-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink shadow-md transition hover:bg-white disabled:opacity-0 sm:flex"
          >
            <span aria-hidden="true">&larr;</span>
          </button>
          <button
            type="button"
            onClick={() => scrollTo(Math.min(photos.length - 1, active + 1))}
            disabled={active === photos.length - 1}
            aria-label={dict.catchDetail.nextPhoto}
            className="absolute right-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink shadow-md transition hover:bg-white disabled:opacity-0 sm:flex"
          >
            <span aria-hidden="true">&rarr;</span>
          </button>

          <p aria-live="polite" className="mt-3 text-center text-sm text-slate-600">
            {format(dict.catchDetail.photoOf, {
              index: active + 1,
              total: photos.length,
            })}
          </p>

          <ul className="mt-3 flex flex-wrap justify-center gap-2">
            {photos.map((photo, index) => (
              <li key={photo.id}>
                <button
                  type="button"
                  onClick={() => scrollTo(index)}
                  aria-label={format(dict.catchDetail.photoOf, {
                    index: index + 1,
                    total: photos.length,
                  })}
                  aria-current={index === active ? "true" : undefined}
                  className={`block overflow-hidden rounded-lg border-2 transition ${
                    index === active
                      ? "border-navy-600"
                      : "border-transparent opacity-70 hover:opacity-100"
                  }`}
                >
                  <Image
                    src={photoThumbUrl(photo.id)}
                    alt=""
                    width={64}
                    height={64}
                    unoptimized
                    className="h-14 w-14 object-cover"
                  />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
