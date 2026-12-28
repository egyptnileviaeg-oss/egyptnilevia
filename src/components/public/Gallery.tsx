"use client";

import { ChevronLeft, ChevronRight, Images, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { photoAt, photoSrcSet } from "@/lib/photo";
import type { PublicImage } from "@/server/modules/public";
import { MediaFrame } from "./Media";

export type GalleryLabels = {
  viewAll: string;
  photoOf: string;
  previous: string;
  next: string;
  close: string;
  noImage: string;
  photos: string;
};

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/** Fullscreen photo viewer: arrows, swipe-free keyboard control (←, →, Esc), focus kept inside while open. */
function Lightbox({ images, index, onIndex, onClose, labels }: { images: PublicImage[]; index: number; onIndex: (i: number) => void; onClose: () => void; labels: GalleryLabels }) {
  const ref = useRef<HTMLDialogElement>(null);
  const go = useCallback((d: number) => onIndex((index + d + images.length) % images.length), [index, images.length, onIndex]);
  useEffect(() => {
    const dlg = ref.current;
    if (dlg && !dlg.open) dlg.showModal();
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(document.dir === "rtl" ? -1 : 1);
      if (e.key === "ArrowLeft") go(document.dir === "rtl" ? 1 : -1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go]);
  const img = images[index];
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={labels.photos}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-navy-950/95 p-0 text-white backdrop:bg-navy-950/80"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-4 py-3 sm:px-6">
          <p className="text-sm text-white/80 tabular-nums" aria-live="polite">
            {fill(labels.photoOf, { n: index + 1, total: images.length })}
          </p>
          <button type="button" onClick={() => ref.current?.close()} aria-label={labels.close} className="rounded-full p-2 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white">
            <X aria-hidden className="size-6" />
          </button>
        </div>
        <div className="relative flex-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img.url} srcSet={photoSrcSet(img.url, img.width)} sizes="100vw" alt={img.alt} className="absolute inset-0 m-auto max-h-full max-w-full object-contain px-2 sm:px-16" />
          {images.length > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} aria-label={labels.previous} className="absolute start-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white sm:start-4">
                <ChevronLeft aria-hidden className="size-6 rtl:rotate-180" />
              </button>
              <button type="button" onClick={() => go(1)} aria-label={labels.next} className="absolute end-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white sm:end-4">
                <ChevronRight aria-hidden className="size-6 rtl:rotate-180" />
              </button>
            </>
          )}
        </div>
        {images.length > 1 && (
          <ul className="flex gap-2 overflow-x-auto px-4 py-3 sm:justify-center">
            {images.map((im, i) => (
              <li key={im.url} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onIndex(i)}
                  aria-label={fill(labels.photoOf, { n: i + 1, total: images.length })}
                  aria-current={i === index}
                  className={`block h-14 w-20 overflow-hidden rounded-md border-2 ${i === index ? "border-gold-500" : "border-transparent opacity-60 hover:opacity-100"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photoAt(im.url, 480, im.width)} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}

/**
 * The phone carousel and the desktop grid are both in the page and both hold the first photo. With the same
 * `sizes` the browser picks one file for both and downloads it once (D-082).
 */
const FIRST_SIZES = "(min-width: 768px) 62vw, 90vw";

/**
 * Tour and excursion photos: one photo fills the width; several show a large photo and a grid with
 * "View all photos"; on phones they become a swipeable carousel. Every photo opens the lightbox.
 */
export function ProductGallery({ images, labels }: { images: PublicImage[]; labels: GalleryLabels }) {
  const [open, setOpen] = useState<number | null>(null);
  if (images.length === 0) return <MediaFrame image={null} sizes="100vw" className="aspect-[21/9] rounded-2xl" label={labels.noImage} />;
  const [first, ...rest] = images;
  const side = rest.slice(0, 4);
  const tile = (img: PublicImage, i: number, className: string, sizes: string, priority = false) => (
    <button type="button" onClick={() => setOpen(i)} aria-label={fill(labels.photoOf, { n: i + 1, total: images.length })} className={`group relative block overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${className}`}>
      <MediaFrame image={img} sizes={sizes} priority={priority} className="absolute! inset-0" imgClassName="transition-transform duration-700 group-hover:scale-[1.03]" />
    </button>
  );
  return (
    <section aria-label={labels.photos}>
      {/* Phones: swipeable carousel */}
      <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 md:hidden">
        {images.map((img, i) => (
          <li key={img.url} className="w-[86%] shrink-0 snap-center">
            {tile(img, i, "aspect-[4/3] w-full rounded-2xl", FIRST_SIZES, i === 0)}
          </li>
        ))}
      </ul>
      {/* Larger screens: hero photo plus grid */}
      <div className={`relative hidden gap-3 md:grid ${side.length ? "grid-cols-[2fr_1fr] lg:grid-cols-[1.6fr_1fr]" : ""}`}>
        {tile(first, 0, `${side.length ? "aspect-[4/3] lg:aspect-[16/11]" : "aspect-[21/9]"} w-full rounded-2xl`, FIRST_SIZES, true)}
        {side.length > 0 && (
          <div className={`grid gap-3 ${side.length >= 3 ? "grid-cols-2 grid-rows-2" : side.length === 2 ? "grid-rows-2" : ""}`}>
            {side.map((img, i) => tile(img, i + 1, `h-full w-full rounded-2xl ${side.length === 3 && i === 0 ? "col-span-2" : ""}`, "25vw"))}
          </div>
        )}
        {images.length > 1 && (
          <button type="button" onClick={() => setOpen(0)} className="absolute end-4 bottom-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-navy-900 shadow-lg hover:bg-grey-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
            <Images aria-hidden className="size-4" />
            {fill(labels.viewAll, { count: images.length })}
          </button>
        )}
      </div>
      {open !== null && <Lightbox images={images} index={open} onIndex={setOpen} onClose={() => setOpen(null)} labels={labels} />}
    </section>
  );
}

/** Photo carousel for guides and website pages: one photo at a time, arrows and dots, opens the lightbox. */
export function PhotoCarousel({ images, labels, title }: { images: PublicImage[]; labels: GalleryLabels; title?: string }) {
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const track = useRef<HTMLUListElement>(null);
  if (images.length === 0) return null;
  const scrollTo = (i: number) => {
    const el = track.current?.children[i] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    setAt(i);
  };
  return (
    <section aria-label={title ?? labels.photos} className="relative">
      <ul
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setAt(Math.round(Math.abs(el.scrollLeft) / Math.max(1, el.clientWidth)));
        }}
        className="flex snap-x snap-mandatory overflow-x-auto rounded-2xl [scrollbar-width:none]"
      >
        {images.map((img, i) => (
          <li key={img.url} className="w-full shrink-0 snap-center">
            <button type="button" onClick={() => setOpen(i)} aria-label={fill(labels.photoOf, { n: i + 1, total: images.length })} className="relative block aspect-[16/9] w-full">
              <MediaFrame image={img} sizes="(min-width: 1024px) 70vw, 100vw" className="absolute! inset-0" />
            </button>
            {img.alt && <p className="mt-2 text-sm text-grey-600">{img.alt}</p>}
          </li>
        ))}
      </ul>
      {images.length > 1 && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-sm text-grey-600 tabular-nums">{fill(labels.photoOf, { n: Math.min(at, images.length - 1) + 1, total: images.length })}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => scrollTo(Math.max(0, at - 1))} disabled={at === 0} aria-label={labels.previous} className="rounded-full border border-grey-300 p-2 text-navy-900 hover:bg-grey-50 disabled:opacity-40">
              <ChevronLeft aria-hidden className="size-5 rtl:rotate-180" />
            </button>
            <button type="button" onClick={() => scrollTo(Math.min(images.length - 1, at + 1))} disabled={at >= images.length - 1} aria-label={labels.next} className="rounded-full border border-grey-300 p-2 text-navy-900 hover:bg-grey-50 disabled:opacity-40">
              <ChevronRight aria-hidden className="size-5 rtl:rotate-180" />
            </button>
          </div>
        </div>
      )}
      {open !== null && <Lightbox images={images} index={open} onIndex={setOpen} onClose={() => setOpen(null)} labels={labels} />}
    </section>
  );
}

