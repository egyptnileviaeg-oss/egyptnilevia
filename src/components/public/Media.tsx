import { Logo } from "@/components/brand/Logo";
import { cn } from "@/lib/cn";
import { photoSizes, photoSrcSet, preloadPhoto } from "@/lib/photo";
import type { PublicImage } from "@/server/modules/public";

/**
 * A stored image, or the designed no-image panel (navy with the boat mark) until licensed photography
 * is uploaded (Q8). The panel is decorative and carries no fake photo.
 */
export function MediaFrame({
  image,
  sizes,
  className,
  priority,
  label,
  imgClassName,
}: {
  image: PublicImage | null;
  sizes: string;
  className?: string;
  priority?: boolean;
  label?: string;
  imgClassName?: string;
}) {
  if (priority && image) preloadPhoto(image, sizes);
  return (
    <div className={cn("relative overflow-hidden bg-navy-900", className)}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- uploads are already resized to WebP copies (D-045, D-073)
        <img
          src={image.url}
          srcSet={photoSrcSet(image.url, image.width)}
          sizes={photoSizes(sizes)}
          alt={image.alt}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          className={cn("absolute inset-0 size-full object-cover", imgClassName)}
          style={image.position ? { objectPosition: image.position } : undefined}
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_30%_20%,#123f5a_0%,#0b2742_70%)]">
          <Logo variant="mark-reversed" height={44} alt="" className="opacity-40" />
          {label && <span className="text-xs tracking-wide text-ivory-50/50">{label}</span>}
        </div>
      )}
    </div>
  );
}
