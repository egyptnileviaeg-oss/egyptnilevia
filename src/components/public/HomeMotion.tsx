"use client";

import { useEffect } from "react";

/**
 * Subtle homepage motion: `[data-reveal]` blocks fade up as they enter the viewport (the hero copy rises
 * in with CSS, see globals.css). Only blocks still below the screen are hidden first, so nothing already
 * visible flickers. Nothing runs for visitors who prefer reduced motion; without JavaScript all content
 * is simply visible. Uses the browser's own animations, so there is no animation library to download.
 */
export function HomeMotion() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const line = window.innerHeight * 0.88;
    const waiting = [...document.querySelectorAll<HTMLElement>("[data-reveal]")].filter(
      (el) => el.getBoundingClientRect().top > line,
    );
    const show = (el: HTMLElement) => el.style.removeProperty("opacity");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting) continue;
          observer.unobserve(target);
          show(target as HTMLElement);
          target.animate(
            [
              { opacity: 0, transform: "translateY(36px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 1000, easing: "cubic-bezier(0.25, 0.46, 0.45, 0.94)" },
          );
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    for (const el of waiting) {
      el.style.opacity = "0";
      observer.observe(el);
    }
    return () => {
      observer.disconnect();
      waiting.forEach(show);
    };
  }, []);
  return null;
}
