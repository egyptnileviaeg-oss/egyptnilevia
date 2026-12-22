"use client";

import { useEffect, useRef, useState } from "react";
import { photoSizes, photoSrcSet } from "@/lib/photo";

type Img = { url: string; alt: string; width?: number | null };

/**
 * Hero media (ARCHITECTURE.md §9, D-064). The dashboard chooses video or image. The poster or desktop
 * photo is the LCP element; a separate phone photo is served below 768px. A video is attached only after
 * load, on screens of 768px and wider, and never for visitors who prefer reduced motion or save data,
 * so phones never download it.
 */
export function HeroVideo({
  poster,
  mobile = null,
  video,
  mode = "video",
  position = null,
}: {
  poster: Img | null;
  mobile?: Img | null;
  video: { url: string; type: string } | null;
  mode?: "video" | "image";
  position?: string | null;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [play, setPlay] = useState(false);
  const useVideo = mode === "video" && !!video;
  useEffect(() => {
    if (!useVideo) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = !window.matchMedia("(min-width: 768px)").matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (reduce || saveData || small) return;
    const start = () => setPlay(true);
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, [useVideo]);
  useEffect(() => {
    if (play) ref.current?.play().catch(() => undefined);
  }, [play]);
  if (!poster && !mobile && !video) return null;
  const style = position ? { objectPosition: position } : undefined;
  const desktop = poster ?? mobile;
  return (
    <div aria-hidden className="absolute inset-0 -z-20">
      {desktop && (
        <picture>
          {mobile && <source media="(max-width: 767px)" srcSet={photoSrcSet(mobile.url, mobile.width) ?? mobile.url} sizes={photoSizes("100vw")} />}
          <img src={desktop.url} srcSet={photoSrcSet(desktop.url, desktop.width)} sizes={photoSizes("100vw")} alt="" fetchPriority="high" className="size-full object-cover" style={style} />
        </picture>
      )}
      {useVideo && play && (
        <video
          ref={ref}
          muted
          loop
          playsInline
          autoPlay
          preload="none"
          disablePictureInPicture
          className="absolute inset-0 size-full object-cover"
          style={style}
        >
          <source src={video!.url} type={video!.type} />
        </video>
      )}
    </div>
  );
}
