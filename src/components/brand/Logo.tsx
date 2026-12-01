import Image from "next/image";
import { cn } from "@/lib/cn";

/**
 * Logo variants are produced from the supplied artwork only (brand/build_logo_variants.py).
 * Never re-typeset the wordmark or change proportions; width/height keep the source ratio.
 */
const variants = {
  "full-color": { src: "/brand/logo-full-color.png", width: 1140, height: 824 },
  "full-reversed": { src: "/brand/logo-reversed.png", width: 1140, height: 824 },
  "full-mono-navy": { src: "/brand/logo-mono-navy.png", width: 1140, height: 824 },
  "full-mono-ivory": { src: "/brand/logo-mono-ivory.png", width: 1140, height: 824 },
  "mark-color": { src: "/brand/mark-color.png", width: 677, height: 520 },
  "mark-reversed": { src: "/brand/mark-reversed.png", width: 677, height: 520 },
  "wordmark-color": { src: "/brand/wordmark-color.png", width: 1140, height: 280 },
  "wordmark-reversed": { src: "/brand/wordmark-reversed.png", width: 1140, height: 280 },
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
  return (
    <Image
      src={v.src}
      width={width}
      height={height}
      alt={alt}
      priority={priority}
      sizes={`${width}px`}
      className={cn("block h-auto max-w-full select-none", className)}
      style={{ height, width: "auto" }}
      draggable={false}
    />
  );
}
