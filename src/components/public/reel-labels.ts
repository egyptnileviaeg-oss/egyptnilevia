import type { Messages } from "@/i18n/messages/en";
import type { ReelLabels } from "./ReelCarousel";

export const reelLabels = (t: Messages): ReelLabels => ({
  play: t.product.playVideo,
  close: t.product.closeVideo,
  previous: t.product.previousVideos,
  next: t.product.nextVideos,
});
