import type { ReactNode } from "react";
import type { LogoSlotView } from "@/server/modules/cms/brand";

/**
 * An uploaded header or footer logo (D-067), with an optional separate phone version. Falls back to
 * `children` (the brand artwork) when nothing is uploaded.
 */
export function CustomLogo({ logo, children, priority }: { logo?: LogoSlotView | null; children: ReactNode; priority?: boolean }) {
  if (!logo?.src) return <>{children}</>;
  const img = (src: string, h: number, w: number | null, cls: string) => (
    // eslint-disable-next-line @next/next/no-img-element -- uploaded files are already optimised WebP
    <img src={src} alt="" height={h} width={w ?? undefined} style={{ height: h, width: "auto" }} className={cls} fetchPriority={priority ? "high" : undefined} />
  );
  return logo.mobileSrc ? (
    <>
      {img(logo.mobileSrc, logo.mobileHeight, logo.mobileWidth, "block max-w-full md:hidden")}
      {img(logo.src, logo.height, logo.width, "hidden max-w-full md:block")}
    </>
  ) : (
    img(logo.src, logo.height, logo.width, "block max-w-full")
  );
}
