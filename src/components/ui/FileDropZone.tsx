"use client";

import { UploadCloud } from "lucide-react";
import { useState } from "react";
import { Button, DropZone, FileTrigger, Text, isFileDropItem } from "react-aria-components";
import { cn } from "@/lib/cn";

export type FileRejection = { file: File; reason: "type" | "size" };

/**
 * Drag-and-drop or browse file picker with client-side type/size pre-checks.
 * Client checks are a convenience only; the server re-validates every upload (SECURITY.md §1).
 * Uploading itself is wired to the media API in Phase 6–7.
 */
export function FileDropZone({
  label,
  hint,
  browseLabel,
  accept,
  maxBytes,
  multiple,
  onFiles,
  onReject,
}: {
  label: string;
  hint: string;
  browseLabel: string;
  accept: string[];
  maxBytes: number;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  onReject?: (rejections: FileRejection[]) => void;
}) {
  const [active, setActive] = useState(false);
  const handle = (files: File[]) => {
    const ok: File[] = [];
    const bad: FileRejection[] = [];
    for (const f of files) {
      if (!accept.includes(f.type)) bad.push({ file: f, reason: "type" });
      else if (f.size > maxBytes) bad.push({ file: f, reason: "size" });
      else ok.push(f);
    }
    if (ok.length) onFiles(multiple ? ok : ok.slice(0, 1));
    if (bad.length) onReject?.(bad);
  };
  return (
    <DropZone
      aria-label={label}
      getDropOperation={(types) => (accept.some((t) => types.has(t)) ? "copy" : "cancel")}
      onDropEnter={() => setActive(true)}
      onDropExit={() => setActive(false)}
      onDrop={async (e) => {
        setActive(false);
        const files = await Promise.all(e.items.filter(isFileDropItem).map((i) => i.getFile()));
        handle(files);
      }}
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-[8px] border-2 border-dashed px-6 py-10 text-center transition-colors outline-none",
        active ? "border-blue-500 bg-blue-100" : "border-grey-300 bg-grey-50",
        "data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500",
      )}
    >
      <UploadCloud aria-hidden className="size-8 text-grey-500" strokeWidth={1.5} />
      <Text slot="label" className="text-sm font-medium text-navy-900">
        {label}
      </Text>
      <p className="text-xs text-grey-500">{hint}</p>
      <FileTrigger
        acceptedFileTypes={accept}
        allowsMultiple={multiple}
        onSelect={(list) => list && handle(Array.from(list))}
      >
        <Button className="rounded-[2px] border border-navy-900 px-4 py-2 text-sm font-medium text-navy-900 outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500 data-[hovered]:bg-navy-900 data-[hovered]:text-white">
          {browseLabel}
        </Button>
      </FileTrigger>
    </DropZone>
  );
}
