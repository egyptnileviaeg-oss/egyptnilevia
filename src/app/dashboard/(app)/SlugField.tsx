"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, RefreshCw, TriangleAlert } from "lucide-react";
import { slugify } from "@/lib/slug";
import { hintText, inputClass, labelText } from "./form-bits";
import { checkSlugAction } from "./translate-actions";

/**
 * "Web address" field that fills itself from the title while the editor types (D-071). Once the address is
 * typed by hand it is never replaced, unless "Build from title" is pressed. Existing addresses start locked,
 * so published links never change by accident; the server keeps a 301 when a published one does change.
 * Works inside the dashboard's uncontrolled forms: it listens to the form's `titleName` input.
 */
export function SlugField({
  kind,
  id,
  locale,
  defaultValue,
  published,
  title,
  titleName = "title",
  max = 160,
  label = "Web address",
}: {
  kind: "product" | "article" | "page" | "guide" | "destination";
  id: string | null;
  locale: string;
  defaultValue: string;
  published?: boolean;
  /** The saved title, to tell an address built from it from one typed by hand. */
  title?: string;
  titleName?: string;
  max?: number;
  label?: string;
}) {
  const inputId = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(defaultValue);
  // A draft whose address is still the one built from its title keeps following the title.
  const [manual, setManual] = useState(
    !!defaultValue && (!!published || slugify(title ?? "").slice(0, max) !== defaultValue),
  );
  const [result, setResult] = useState<{ for: string; available: boolean; valid: boolean; suggestion: string } | null>(null);
  const check = value && result?.for === value ? result : null;

  const titleInput = () =>
    ref.current?.form?.elements.namedItem(titleName) as HTMLInputElement | HTMLTextAreaElement | null;

  useEffect(() => {
    const title = titleInput();
    if (!title || manual) return;
    const sync = () => setValue(slugify(title.value).slice(0, max));
    title.addEventListener("input", sync);
    return () => title.removeEventListener("input", sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manual, titleName, max]);

  // Availability, checked shortly after typing stops.
  useEffect(() => {
    if (!value) return;
    const t = setTimeout(async () => setResult({ for: value, ...(await checkSlugAction(kind, locale, value, id)) }), 450);
    return () => clearTimeout(t);
  }, [value, kind, locale, id]);

  const changed = published && defaultValue && value && value !== defaultValue;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className={labelText}>
        {label}
      </label>
      <div className="flex gap-2">
        <input
          ref={ref}
          id={inputId}
          name="slug"
          value={value}
          maxLength={max}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => {
            setManual(true);
            setValue(e.target.value.toLowerCase().replace(/\s+/g, "-"));
          }}
          onBlur={() => setValue((v) => slugify(v).slice(0, max))}
          className={`${inputClass} min-w-0 flex-1 font-mono text-[13px]`}
        />
        <button
          type="button"
          title="Build the address again from the title"
          onClick={() => {
            const t = titleInput()?.value ?? "";
            if (published && defaultValue && !confirm("This address is live. Change it? The old address will redirect to the new one."))
              return;
            setValue(slugify(t).slice(0, max));
            setManual(false);
          }}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-admin-line bg-white px-3 text-sm text-admin-900 hover:border-admin-900"
        >
          <RefreshCw aria-hidden className="size-4" />
          <span className="hidden sm:inline">Build from title</span>
        </button>
      </div>
      <span className={hintText} aria-live="polite">
        {check && !check.valid ? (
          <span className="inline-flex items-center gap-1 text-[#9a3412]">
            <TriangleAlert aria-hidden className="size-4" /> Use letters, numbers and hyphens only.
          </span>
        ) : check && !check.available ? (
          <span className="inline-flex flex-wrap items-center gap-1 text-[#9a3412]">
            <TriangleAlert aria-hidden className="size-4" /> Already used in this language.
            <button
              type="button"
              className="font-medium text-admin-900 underline"
              onClick={() => {
                setValue(check.suggestion);
                setManual(true);
              }}
            >
              Use {check.suggestion}
            </button>
          </span>
        ) : check?.available ? (
          <span className="inline-flex items-center gap-1 text-[#166534]">
            <Check aria-hidden className="size-4" /> Available.{" "}
            {manual ? "Typed by hand: the title no longer changes it." : "Follows the title until you edit it."}
          </span>
        ) : (
          "Built from the title automatically. Leave empty to build it when saving."
        )}
        {changed && (
          <span className="mt-1 block text-[#9a3412]">
            This address is live: after saving, /{defaultValue} redirects to the new address (301).
          </span>
        )}
      </span>
    </div>
  );
}
