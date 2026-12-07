"use client";

import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { useState, useTransition } from "react";
import type { Locale } from "@/i18n/config";
import { setFavoriteAction } from "@/app/[locale]/(site)/saved/actions";
import { cn } from "@/lib/cn";

/** Heart on every tour card: saves the experience, or sends a visitor to sign in first. */
export function CardSave({ productId, locale, label }: { productId: string; locale: Locale; label: string }) {
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={label}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await setFavoriteAction(locale, productId, !saved);
          if (r === "signin") router.push(`/${locale}/login?next=${encodeURIComponent(window.location.pathname)}`);
          else setSaved(!saved);
        })
      }
      className="relative z-10 flex size-9 items-center justify-center rounded-full bg-white/90 text-navy-900 shadow-sm backdrop-blur transition hover:scale-105 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
    >
      <Heart aria-hidden className={cn("size-4", saved && "fill-danger-600 text-danger-600")} />
    </button>
  );
}
