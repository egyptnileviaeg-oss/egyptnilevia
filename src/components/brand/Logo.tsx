import Image from "next/image";
import { cn } from "@/lib/cn";

/**
 * Logo variants are produced from the supplied artwork only (brand/build_logo_variants.py).
 * Never re-typeset the wordmark or change proportions; width/height keep the source ratio.
 */
const variants = {
  "full-color": { src: "/brand/v2/logo-full-color.png", width: 1140, height: 1188 },
  "full-reversed": { src: "/brand/v2/logo-reversed.png", width: 1140, height: 1182 },
  "full-mono-navy": { src: "/brand/v2/logo-mono-navy.png", width: 1140, height: 1188 },
  "full-mono-ivory": { src: "/brand/v2/logo-mono-ivory.png", width: 1140, height: 1188 },
  "mark-color": { src: "/brand/v2/mark-color.png", width: 677, height: 493 },
  "mark-reversed": { src: "/brand/v2/mark-reversed.png", width: 677, height: 479 },
  "wordmark-color": { src: "/brand/v2/wordmark-color.png", width: 1140, height: 301 },
  "wordmark-dark": { src: "/brand/v2/wordmark-dark.png", width: 1140, height: 301 },
  "wordmark-reversed": { src: "/brand/v2/wordmark-reversed.png", width: 1140, height: 296 },
} as const;

export type LogoVariant = keyof typeof variants;

type LogoProps = {
  variant: LogoVariant;
  /** Rendered height in CSS pixels; width follows the artwork's aspect ratio. */
  height: number;
  className?: string;
  priority?: boolean;
  /** Accessible name. Pass "" when the logo sits inside a link that is already labelled. */
  alt?: string;
};

export function Logo({ variant, height, className, priority, alt = "Egypt Nilevia" }: LogoProps) {
  const v = variants[variant];
  const width = Math.round((v.width / v.height) * height);
  // No `sizes`: Next then offers normal and double density only. Listing a width made phones with
  // triple density fetch a 640 px logo of 113 KB (D-082).
  return (
    <Image
      src={v.src}
      width={width}
      height={height}
      alt={alt}
      priority={priority}
      className={cn("block h-auto max-w-full select-none", className)}
      style={{ height, width: "auto" }}
      draggable={false}
    />
  );
}
