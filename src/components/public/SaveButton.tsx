"use client";

import { Heart } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import type { Locale } from "@/i18n/config";
import { setFavoriteAction } from "@/app/[locale]/(site)/saved/actions";
import { cn } from "@/lib/cn";

/** Adds or removes the experience from the signed-in customer's saved list (server action, optimistic UI). */
export function SaveButton({
  productId,
  initial,
  locale,
  labels,
}: {
  productId: string;
  initial: boolean;
  locale: Locale;
  labels: { save: string; saved: string };
}) {
  const [saved, setSaved] = useOptimistic(initial);
  const [, start] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={saved}
      onClick={() =>
        start(async () => {
          setSaved(!saved);
          await setFavoriteAction(locale, productId, !saved);
        })
      }
      className="mt-4 flex w-full items-center justify-center gap-2 rounded-[2px] border border-navy-900 px-4 py-2.5 text-sm font-medium text-navy-900 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
    >
      <Heart aria-hidden className={cn("size-4", saved && "fill-danger-600 text-danger-600")} />
      {saved ? labels.saved : labels.save}
    </button>
  );
}
