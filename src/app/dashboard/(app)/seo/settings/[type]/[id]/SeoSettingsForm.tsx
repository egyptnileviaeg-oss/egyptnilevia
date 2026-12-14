"use client";

import { useActionState, useState } from "react";
import { inputClass, labelText, Message, primaryButton } from "../../../../form-bits";
import { saveSeoSettingsAction } from "../../../actions";

type Values = {
  title: string | null;
  description: string | null;
  focusKeyword: string | null;
  secondaryKeywords: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  canonicalUrl: string | null;
  noindex: boolean;
};

/** One language's search settings. Empty fields fall back to the page's own texts, shown as placeholders. */
export function SeoSettingsForm({
  entityType,
  entityId,
  locale,
  values,
  fallback,
}: {
  entityType: string;
  entityId: string;
  locale: string;
  values: Values | null;
  fallback: { title: string; description: string };
}) {
  const [state, action, pending] = useActionState(saveSeoSettingsAction, { status: "idle" });
  const [title, setTitle] = useState(values?.title ?? "");
  const [description, setDescription] = useState(values?.description ?? "");
  const shownTitle = title || fallback.title;
  const shownDescription = description || fallback.description;
  const count = (n: number, max: number) => (
    <span className={`text-xs ${n > max ? "text-danger-600" : "text-admin-muted"}`}>
      {n} / {max}
    </span>
  );
  const field = (name: keyof Values, label: string, max: number, hint?: string, placeholder?: string) => (
    <label className="flex flex-col gap-1">
      <span className={labelText}>{label}</span>
      <input name={name} maxLength={max} defaultValue={(values?.[name] as string | null) ?? ""} placeholder={placeholder} className={inputClass} />
      {hint && <span className="text-xs text-admin-muted">{hint}</span>}
    </label>
  );
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="entityType" value={entityType} />
      <input type="hidden" name="entityId" value={entityId} />
      <input type="hidden" name="locale" value={locale} />
      <div className="rounded-xl border border-admin-line bg-admin-soft/40 p-4" aria-label="Search result preview">
        <p className="truncate text-lg text-[#1a0dab]">{shownTitle}</p>
        <p className="mt-1 line-clamp-2 text-sm text-grey-700">{shownDescription || "No description yet."}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="flex items-center justify-between">
            <span className={labelText}>Search title</span>
            {count(shownTitle.length, 60)}
          </span>
          <input name="title" maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={fallback.title} className={inputClass} />
        </label>
        {field("focusKeyword", "Target search phrase", 120, "The main phrase this page should rank for. Checked against the title in the SEO overview.")}
      </div>
      <label className="flex flex-col gap-1">
        <span className="flex items-center justify-between">
          <span className={labelText}>Search description</span>
          {count(shownDescription.length, 160)}
        </span>
        <textarea name="description" rows={3} maxLength={320} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={fallback.description} className={inputClass} />
      </label>
      {field("secondaryKeywords", "Related and long-tail phrases", 500, "Separate with commas. For writers only: search engines ignore keyword tags, so use these phrases naturally in the page text.")}
      <div className="grid gap-4 md:grid-cols-2">
        {field("ogTitle", "Social share title", 160, "Shown when the page is shared on Facebook, WhatsApp or X. Empty uses the search title.")}
        {field("ogDescription", "Social share description", 320, "Empty uses the search description.")}
      </div>
      {field("canonicalUrl", "Canonical address", 500, "Only when another page holds the main version of this content. Empty means this page is the main version.", "/en/tours/…")}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="noindex" defaultChecked={values?.noindex ?? false} className="size-4" />
        Hide this language version from search engines (noindex)
      </label>
      <Message state={state} />
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>
        {pending ? "Saving…" : "Save search settings"}
      </button>
    </form>
  );
}
