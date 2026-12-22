import type { Page } from "@playwright/test";

/**
 * Waits until entrance animations have finished, so a contrast check reads the page as visitors see it and
 * not a half-faded frame. Endless animations (loading shimmer) are left out.
 */
export async function animationsSettled(page: Page) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== "running" || a.effect?.getComputedTiming().endTime === Infinity),
  );
}
