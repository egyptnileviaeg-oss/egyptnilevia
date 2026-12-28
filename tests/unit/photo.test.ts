import { describe, expect, it } from "vitest";
import { embedFor } from "@/lib/content/embed";
import { photoAt, photoSizes, photoSrcSet, videoCover } from "@/lib/photo";

describe("photo sources", () => {
  const url = "/media/images/abc/nile-boat.webp";
  it("offers the stored copies that are smaller than the photo, then the photo itself", () => {
    expect(photoSrcSet(url, 2400)).toBe(
      "/media/images/abc/nile-boat-480.webp 480w, /media/images/abc/nile-boat-768.webp 768w, /media/images/abc/nile-boat-960.webp 960w, /media/images/abc/nile-boat-1600.webp 1600w, /media/images/abc/nile-boat.webp 2400w",
    );
    expect(photoSrcSet(url, 960)).toBe("/media/images/abc/nile-boat-480.webp 480w, /media/images/abc/nile-boat-768.webp 768w, /media/images/abc/nile-boat.webp 960w");
    expect(photoSrcSet(url, 400)).toBeUndefined();
    expect(photoSrcSet("https://example.com/a.jpg", 2000)).toBeUndefined();
  });
  it("picks one copy for thumbnails and never a copy that was not made", () => {
    expect(photoAt(url, 480, 2400)).toBe("/media/images/abc/nile-boat-480.webp");
    expect(photoAt(url, 480, 400)).toBe(url);
    expect(photoAt("/brand/x.png", 480, 2400)).toBe("/brand/x.png");
  });
});

it("asks phones for a copy that fits a full-width photo", () => {
  expect(photoSizes("(min-width: 1024px) 33vw, 100vw")).toBe("(max-width: 767px) 68vw, (min-width: 1024px) 33vw, 100vw");
  expect(photoSizes("25vw")).toBe("25vw");
});

it("finds a video's cover beside the video", () => {
  expect(videoCover("/media/videos/abc/reef.mp4")).toBe("/media/videos/abc/reef.webp");
  expect(videoCover("/media/videos/abc/reef.webm")).toBe("/media/videos/abc/reef.webp");
});

describe("video links", () => {
  it("accepts only real video ids", () => {
    expect(embedFor("https://youtu.be/dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(embedFor("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(embedFor("https://youtu.be/a/b?q=x")).toBeNull();
  });
});
