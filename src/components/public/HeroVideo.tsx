"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Poster-first hero media (ARCHITECTURE.md §9). The poster is the LCP element; the video source is only
 * attached after the page has loaded, never for visitors who prefer reduced motion or save data.
 */
export function HeroVideo({
  poster,
  video,
}: {
  poster: { url: string; alt: string } | null;
  video: { url: string; type: string } | null;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [play, setPlay] = useState(false);
  useEffect(() => {
    if (!video) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (reduce || saveData) return;
    const start = () => setPlay(true);
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, [video]);
  useEffect(() => {
    if (play) ref.current?.play().catch(() => undefined);
  }, [play]);
  if (!poster && !video) return null;
  return (
    <div aria-hidden className="absolute inset-0 -z-20">
      {poster && (
        // eslint-disable-next-line @next/next/no-img-element -- the poster must be a plain eager image to be the LCP element
        <img src={poster.url} alt="" fetchPriority="high" className="size-full object-cover" />
      )}
      {video && play && (
        <video ref={ref} muted loop playsInline autoPlay preload="none" poster={poster?.url} className="absolute inset-0 size-full object-cover">
          <source src={video.url} type={video.type} />
        </video>
      )}
    </div>
  );
}
