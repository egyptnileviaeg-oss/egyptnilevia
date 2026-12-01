import Image from "next/image";
import { Logo } from "@/components/brand/Logo";
import { cn } from "@/lib/cn";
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
  return (
    <div className={cn("relative overflow-hidden bg-navy-900", className)}>
      {image ? (
        <Image src={image.url} alt={image.alt} fill sizes={sizes} priority={priority} className={cn("object-cover", imgClassName)} style={image.position ? { objectPosition: image.position } : undefined} unoptimized />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_30%_20%,#0b3a6e_0%,#011f42_70%)]">
          <Logo variant="mark-reversed" height={44} alt="" className="opacity-40" />
          {label && <span className="text-xs tracking-wide text-ivory-50/50">{label}</span>}
        </div>
      )}
    </div>
  );
}
