"use client";

import { useEffect } from "react";

/** Videos this browser could not read (for example an unsupported codec); not tried again in this tab. */
const skipped = new Set<string>();
let running: Promise<void> | null = null;

/** Makes a cover picture from the first frame of every uploaded video that has none (D-082). */
export function makeVideoCovers(): Promise<void> {
  running = (running ?? Promise.resolve()).then(run).catch(() => undefined);
  return running;
}

async function run() {
  const res = await fetch("/api/media/cover");
  if (!res.ok) return;
  const { videos } = (await res.json()) as { videos: { id: string; url: string }[] };
  for (const v of videos) {
    if (skipped.has(v.id)) continue;
    const frame = await firstFrame(v.url).catch(() => null);
    if (!frame) {
      skipped.add(v.id);
      continue;
    }
    const body = new FormData();
    body.set("id", v.id);
    body.set("file", frame, "cover.jpg");
    const saved = await fetch("/api/media/cover", { method: "POST", body });
    if (!saved.ok) skipped.add(v.id);
  }
}

function firstFrame(url: string): Promise<Blob | null> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const finish = (done: () => void) => {
      clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
      done();
    };
    const timer = setTimeout(() => finish(() => reject(new Error("timeout"))), 30_000);
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.onerror = () => finish(() => reject(new Error("unreadable")));
    video.onloadedmetadata = () => {
      video.currentTime = 0.1;
    };
    video.onseeked = () => {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d")?.drawImage(video, 0, 0);
      canvas.toBlob((b) => finish(() => resolve(b)), "image/jpeg", 0.9);
    };
    video.src = url;
  });
}

/** Runs quietly after the dashboard has loaded, so older videos get their covers without any staff work. */
export function VideoCovers() {
  useEffect(() => {
    const timer = setTimeout(() => void makeVideoCovers(), 4000);
    return () => clearTimeout(timer);
  }, []);
  return null;
}
