"use client";

import { photoSrcSet, videoCover } from "@/lib/photo";
import { ChevronLeft, ChevronRight, Play, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * Featured reels (D-067): a swipeable carousel of covers; a click opens the video in a modal dialog
 * that plays with sound (started by the click, so browsers allow it). Esc or ✕ closes it and stops it.
 */
export type ReelItem = { id: string; title: string; poster: { url: string; alt: string; width?: number | null } | null; video: string | null; embed: string | null; socialUrl: string | null };
export type ReelLabels = { play: string; close: string; previous: string; next: string };

const withAutoplay = (url: string) => `${url}${url.includes("?") ? "&" : "?"}autoplay=1`;

/**
 * The cover of an uploaded video: a small picture of its first frame (D-082). Loading the video itself for
 * this cost about 400 KB each. A video without a picture yet shows its first frame, once it is nearly in view.
 */
function VideoCover({ video }: { video: string }) {
  const [state, setState] = useState<"picture" | "waiting" | "frame">("picture");
  const waiting = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (state !== "waiting" || !waiting.current) return;
    const seen = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setState("frame");
      },
      { rootMargin: "100px" },
    );
    seen.observe(waiting.current);
    return () => seen.disconnect();
  }, [state]);
  const cls = "pointer-events-none absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]";
  if (state === "waiting") return <span ref={waiting} aria-hidden className="absolute inset-0" />;
  if (state === "frame") return <video src={`${video}#t=0.1`} muted playsInline preload="metadata" aria-hidden tabIndex={-1} className={cls} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- already a small WebP file
    <img
      // The picture can fail before React is listening, so the result is also checked once it takes over.
      ref={(el) => {
        if (el?.complete && el.naturalWidth === 0 && el.currentSrc) setState("waiting");
      }}
      src={videoCover(video)}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setState("waiting")}
      className={cls}
    />
  );
}

export function ReelCarousel({ reels, labels }: { reels: ReelItem[]; labels: ReelLabels }) {
  const track = useRef<HTMLUListElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const [open, setOpen] = useState<ReelItem | null>(null);
  // Everything happens inside the tap itself: phones (iOS Safari above all) only allow sound when
  // play() is called during the user's gesture, not later from an effect.
  const show = (r: ReelItem) => {
    setOpen(r);
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    const v = player.current;
    if (v && r.video) {
      v.muted = false;
      v.poster = r.poster?.url ?? videoCover(r.video);
      v.src = r.video;
      v.play().catch(() => {
        v.muted = true;
        void v.play().catch(() => {});
      });
    }
  };
  const stop = () => {
    const v = player.current;
    if (v) {
      v.pause();
      v.removeAttribute("src");
      v.removeAttribute("poster");
      v.load();
    }
    setOpen(null);
  };
  useEffect(() => () => player.current?.pause(), []);
  const scroll = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl" ? -1 : 1;
    el.scrollBy({ left: dir * rtl * el.clientWidth * 0.8, behavior: "smooth" });
  };
  const arrow =
    "absolute top-1/2 z-10 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-gold-500/60 bg-white/95 text-navy-900 shadow-lg transition hover:bg-navy-900 hover:text-white sm:size-11";
  return (
    <div className="relative mt-10">
      {reels.length > 1 && (
        <>
          <button type="button" onClick={() => scroll(-1)} aria-label={labels.previous} className={`${arrow} -start-2 sm:-start-5`}>
            <ChevronLeft aria-hidden className="size-5 rtl:rotate-180" />
          </button>
          <button type="button" onClick={() => scroll(1)} aria-label={labels.next} className={`${arrow} -end-2 sm:-end-5`}>
            <ChevronRight aria-hidden className="size-5 rtl:rotate-180" />
          </button>
        </>
      )}
      <ul ref={track} className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {reels.map((r) => (
          <li key={r.id} className="w-[46%] shrink-0 snap-start sm:w-[30%] md:w-[23%] lg:w-[18.5%]">
            <button
              type="button"
              onClick={() => show(r)}
              aria-label={labels.play.replace("{title}", r.title).trim()}
              className="group relative block aspect-[9/15] w-full overflow-hidden rounded-[18px] bg-navy-900 shadow-[0_14px_30px_-20px_rgba(7,28,46,0.7)] outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
            >
              {r.poster ? (
                // eslint-disable-next-line @next/next/no-img-element -- uploaded covers are already optimised WebP
                <img src={r.poster.url} srcSet={photoSrcSet(r.poster.url, r.poster.width)} sizes="(min-width: 1024px) 18vw, (min-width: 640px) 30vw, 46vw" alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
              ) : (
                r.video && <VideoCover video={r.video} />
              )}
              <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-navy-950/70 via-transparent to-transparent" />
              <span aria-hidden className="absolute inset-0 flex items-center justify-center">
                <span className="flex size-12 items-center justify-center rounded-full bg-white/90 text-navy-900 shadow-lg transition-transform group-hover:scale-110">
                  <Play className="size-5 translate-x-0.5 fill-current" />
                </span>
              </span>
              {r.title && <span className="absolute inset-x-0 bottom-0 p-3 text-start text-sm font-medium text-white">{r.title}</span>}
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        aria-label={open?.title}
        onClose={stop}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
        className="m-auto w-[min(92vw,30rem)] overflow-visible bg-transparent p-0 backdrop:bg-navy-950/85 md:w-[min(92vw,56rem)]"
      >
        <div className="relative">
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label={labels.close}
              className="absolute -top-12 end-0 flex size-10 items-center justify-center rounded-full bg-white text-navy-900"
            >
              <X aria-hidden className="size-5" />
            </button>
            <div className={`overflow-hidden rounded-2xl bg-black ${open && !open.video ? "aspect-video" : ""}`}>
              <video ref={player} controls playsInline preload="none" className={`max-h-[80vh] w-full ${open?.video ? "" : "hidden"}`} />
              {open && !open.video && open.embed && (
                <iframe
                  key={open.id}
                  src={withAutoplay(open.embed)}
                  title={open.title}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="size-full"
                />
              )}
            </div>
            {open && (open.title || open.socialUrl) && <p className="mt-3 text-center text-white">
              {open.socialUrl ? (
                <a href={open.socialUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                  {open.title}
                </a>
              ) : (
                open.title
              )}
            </p>}
          </div>
      </dialog>
    </div>
  );
}
