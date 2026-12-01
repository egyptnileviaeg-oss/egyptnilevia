"use client";

import { useState } from "react";
import type { PickerMedia } from "@/server/modules/media/library";
import { hintText, labelText, smallButton } from "../form-bits";

/** Chooses one file from the library; `name` carries the chosen id in the form. */
export function MediaPicker({
  name,
  label,
  value,
  library,
  kind = "image",
  disabled,
  onChange,
}: {
  name: string;
  label: string;
  value: string;
  library: PickerMedia[];
  kind?: "image" | "video";
  disabled?: boolean;
  onChange?: (id: string) => void;
}) {
  const [chosen, setChosen] = useState(value);
  const [open, setOpen] = useState(false);
  const current = library.find((m) => m.id === chosen);
  const pick = (id: string) => {
    setChosen(id);
    onChange?.(id);
    setOpen(false);
  };
  return (
    <div className="flex flex-col gap-2">
      <span className={labelText}>{label}</span>
      <input type="hidden" name={name} value={chosen} />
      <div className="flex flex-wrap items-center gap-3">
        {current ? (
          kind === "image" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={current.thumbUrl}
              alt={`Chosen: ${current.filename}`}
              className="h-20 w-28 rounded-[4px] object-cover"
            />
          ) : (
            <span className="text-sm">{current.filename}</span>
          )
        ) : (
          <span className={hintText}>
            {chosen ? "Chosen file is no longer in the library." : "None chosen."}
          </span>
        )}
        {!disabled && (
          <>
            <button type="button" className={smallButton} onClick={() => setOpen(!open)} aria-expanded={open}>
              {open ? "Close" : "Choose"}
            </button>
            {chosen && (
              <button type="button" className={smallButton} onClick={() => pick("")}>
                Remove
              </button>
            )}
          </>
        )}
      </div>
      {open &&
        (library.length === 0 ? (
          <p className={hintText}>
            No {kind === "image" ? "photos" : "videos"} yet. Upload them in the{" "}
            {kind === "image" ? "Media library" : "Video library"} first.
          </p>
        ) : (
          <ul className="grid max-h-72 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5 lg:grid-cols-8">
            {library.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  aria-pressed={chosen === m.id}
                  onClick={() => pick(m.id)}
                  aria-label={`Choose ${m.filename}`}
                  className="block w-full rounded-[4px] border-2 border-transparent text-start text-xs aria-pressed:border-navy-900"
                >
                  {kind === "image" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.thumbUrl} alt="" className="aspect-[3/2] w-full rounded-[2px] object-cover" />
                  ) : (
                    <span className="block truncate p-2">{m.filename}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}
