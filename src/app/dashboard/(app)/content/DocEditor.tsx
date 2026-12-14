"use client";

import { Plus } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import type { DocText } from "@/server/modules/cms/documents";
import type { PickerMedia } from "@/server/modules/media/library";
import type { ActionState } from "../action-state";
import {
  areaClass,
  dangerButton,
  hintText,
  inputClass,
  labelText,
  Message,
  primaryButton,
  secondaryButton,
} from "../form-bits";
import {
  articleStatusAction,
  createArticleAction,
  createLegalPageAction,
  deleteArticleAction,
  saveArticleSettingsAction,
  saveDocTextAction,
  savePageSettingsAction,
} from "./doc-actions";
import { GalleryUploader, type GalleryPhoto } from "./GalleryUploader";
import { MediaPicker } from "./MediaPicker";
import { SlugField } from "../SlugField";

const idle: ActionState = { status: "idle" };

function useRun() {
  const [state, setState] = useState<ActionState>(idle);
  const [pending, start] = useTransition();
  return { state, pending, run: (fn: () => Promise<ActionState>) => start(async () => setState(await fn())) };
}

export function DocTextForm({
  kind,
  id,
  locale,
  languageName,
  text,
  canEdit,
  canPublish,
  legal,
  source,
}: {
  source?: DocText;
  kind: "page" | "article";
  id: string;
  locale: string;
  languageName: string;
  text: DocText | undefined;
  canEdit: boolean;
  canPublish: boolean;
  legal?: boolean;
}) {
  const r = useRun();
  const status = text?.status ?? "DRAFT";
  const editable = canEdit && (status !== "PUBLISHED" || canPublish);
  const dir = locale === "ar" ? "rtl" : "ltr";
  const field = (name: keyof DocText, label: string, max: number, rows?: number, hint?: string) => (
    <label className="flex flex-col gap-1">
      <span className={labelText}>{label}</span>
      {rows ? (
        <textarea
          name={name}
          rows={rows}
          maxLength={max}
          defaultValue={String(text?.[name] ?? "")}
          dir={dir}
          lang={locale}
          className={areaClass}
        />
      ) : (
        <input
          name={name}
          maxLength={max}
          defaultValue={String(text?.[name] ?? "")}
          dir={dir}
          lang={locale}
          className={inputClass}
        />
      )}
      {hint && <span className={hintText}>{hint}</span>}
    </label>
  );
  return (
    <form
      key={locale}
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        r.run(() => saveDocTextAction(kind, id, locale, { ...data, noindex: data.noindex === "on", status: submitter?.value ?? status }));
      }}
    >
      <p className={hintText}>
        {languageName} text is <strong>{status === "PUBLISHED" ? "published" : "a draft"}</strong>.
      </p>
      {source && locale !== "en" && (
        <details className="rounded-md border border-grey-200 bg-grey-50 p-3 text-sm">
          <summary className="cursor-pointer font-medium text-admin-900">
            English text to translate from
          </summary>
          <p className="mt-2 font-medium">{source.title}</p>
          {source.excerpt && <p className="mt-1">{source.excerpt}</p>}
          <pre className="mt-2 font-sans whitespace-pre-wrap">{source.body}</pre>
        </details>
      )}
      <fieldset disabled={!editable} className="flex flex-col gap-4">
        {field("title", "Title", 200)}
        <SlugField kind={kind} id={id} locale={locale} defaultValue={text?.slug ?? ""} title={text?.title} published={status === "PUBLISHED"} max={200} />
        {kind === "article" && field("excerpt", "Summary (shown on cards)", 1000, 2)}
        {field(
          "body",
          "Text",
          60000,
          16,
          "Paragraphs separated by an empty line. ## heading, ### subheading, - bullet, **bold**, *italic*, [link text](/tours or https://…).",
        )}
        {kind === "article" ? (
          <fieldset className="flex flex-col gap-4 rounded-xl border border-admin-line bg-admin-bg/60 p-4">
            <legend className="px-1 text-sm font-semibold text-admin-900">Search engines and sharing</legend>
            <div className="grid gap-4 md:grid-cols-2">
              {field("seoTitle", "Meta title", 160, undefined, "Up to about 60 characters. Leave empty to use the title.")}
              {field("focusKeyword", "Focus keyword (optional)", 100, undefined, "The search phrase this article answers, for your own checks.")}
            </div>
            {field("seoDescription", "Meta description", 320, 2, "Up to about 155 characters. Leave empty to use the summary.")}
            {field("canonicalUrl", "Canonical address (optional)", 500, undefined, "Only when this text first appeared elsewhere: https://… or a path such as /blog/… .")}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="noindex" defaultChecked={!!text?.noindex} /> Hide this language from search engines (noindex)
            </label>
          </fieldset>
        ) : (
          <>
            {field("seoTitle", "Search engine title (optional)", 160)}
            {field("seoDescription", "Search engine description (optional)", 320, 2)}
          </>
        )}
        {legal && (
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              name="legalReviewed"
              defaultChecked={text?.legalReviewed}
              className="mt-1"
            />
            <span>
              A qualified person has reviewed this {languageName} legal text. Legal pages stay hidden until
              this is ticked.
            </span>
          </label>
        )}
      </fieldset>
      <Message state={r.state} />
      {canEdit && !editable && (
        <p className={hintText}>This text is live. Changing it needs the right to publish.</p>
      )}
      {editable && (
        <div className="flex flex-wrap gap-2">
          <button type="submit" value={status} disabled={r.pending} className={primaryButton}>
            {r.pending ? "Saving…" : status === "PUBLISHED" ? "Save" : "Save as draft"}
          </button>
          {canPublish && status !== "PUBLISHED" && (
            <button type="submit" value="PUBLISHED" disabled={r.pending} className={primaryButton}>
              Save and publish {languageName}
            </button>
          )}
          {canPublish && status === "PUBLISHED" && (
            <button type="submit" value="DRAFT" disabled={r.pending} className={secondaryButton}>
              Save and hide {languageName}
            </button>
          )}
        </div>
      )}
    </form>
  );
}

export function PageSettingsForm({
  id,
  heroAssetId,
  gallery,
  status,
  images,
  canPublish,
}: {
  id: string;
  heroAssetId: string;
  gallery: GalleryPhoto[];
  status: string;
  images: PickerMedia[];
  canPublish: boolean;
}) {
  const r = useRun();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        r.run(() =>
          savePageSettingsAction(id, {
            heroAssetId: d.get("heroAssetId"),
            status: d.get("status"),
            galleryAssetIds: d.getAll("galleryAssetIds").map(String),
          }),
        );
      }}
    >
      <fieldset disabled={!canPublish} className="flex flex-col gap-4">
        <MediaPicker
          name="heroAssetId"
          label="Header photo (optional)"
          value={heroAssetId}
          library={images}
          disabled={!canPublish}
        />
        <GalleryUploader
          name="galleryAssetIds"
          label="Photo carousel"
          hint="Shown as a swipeable carousel on the page, in this order. Leave empty for no carousel."
          value={gallery}
          disabled={!canPublish}
        />
        <label className="flex max-w-xs flex-col gap-1">
          <span className={labelText}>Page status</span>
          <select
            name="status"
            defaultValue={
              status === "PUBLISHED" ? "PUBLISHED" : status === "UNPUBLISHED" ? "UNPUBLISHED" : "DRAFT"
            }
            className={inputClass}
          >
            <option value="DRAFT">Draft (hidden)</option>
            <option value="PUBLISHED">Published</option>
            <option value="UNPUBLISHED">Offline</option>
          </select>
        </label>
      </fieldset>
      <Message state={r.state} />
      {canPublish && (
        <div>
          <button type="submit" disabled={r.pending} className={primaryButton}>
            Save settings
          </button>
        </div>
      )}
    </form>
  );
}

type Opt = { value: string; label: string };
export function ArticleSettingsForm({
  a,
  options,
  images,
  canEdit,
}: {
  a: {
    id: string;
    categoryId: string;
    authorId: string;
    coverAssetId: string;
    ogAssetId: string;
    isFeatured: boolean;
    tagIds: string[];
  };
  options: { categories: Opt[]; authors: Opt[]; tags: Opt[] };
  images: PickerMedia[];
  canEdit: boolean;
}) {
  const r = useRun();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        r.run(() =>
          saveArticleSettingsAction(a.id, {
            categoryId: d.get("categoryId"),
            authorId: d.get("authorId"),
            coverAssetId: d.get("coverAssetId"),
            ogAssetId: d.get("ogAssetId"),
            isFeatured: d.get("isFeatured") === "on",
            tagIds: d.getAll("tagIds").map(String),
          }),
        );
      }}
    >
      <fieldset disabled={!canEdit} className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className={labelText}>Category</span>
            <select name="categoryId" defaultValue={a.categoryId} className={inputClass}>
              {options.categories.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelText}>Author</span>
            <select name="authorId" defaultValue={a.authorId} className={inputClass}>
              <option value="">No author shown</option>
              {options.authors.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid gap-4">
          <MediaPicker name="coverAssetId" label="Cover photo" value={a.coverAssetId} library={images} disabled={!canEdit} />
          <MediaPicker
            name="ogAssetId"
            label="Social sharing photo (optional, 1200 × 630)"
            value={a.ogAssetId}
            library={images}
            disabled={!canEdit}
          />
        </div>
        {options.tags.length > 0 && (
          <fieldset className="flex flex-col gap-2">
            <legend className={labelText}>Tags</legend>
            <div className="flex flex-wrap gap-3">
              {options.tags.map((t) => (
                <label key={t.value} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    name="tagIds"
                    value={t.value}
                    defaultChecked={a.tagIds.includes(t.value)}
                  />
                  {t.label}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="isFeatured" defaultChecked={a.isFeatured} /> Feature this article first
          on the travel guide
        </label>
      </fieldset>
      <Message state={r.state} />
      {canEdit && (
        <div>
          <button type="submit" disabled={r.pending} className={primaryButton}>
            Save settings
          </button>
        </div>
      )}
    </form>
  );
}

export function ArticleStatusPanel({
  id,
  status,
  publishAt,
  canPublish,
}: {
  id: string;
  status: string;
  publishAt: string;
  canPublish: boolean;
}) {
  const r = useRun();
  const [when, setWhen] = useState(publishAt);
  const label: Record<string, string> = {
    DRAFT: "Draft",
    SCHEDULED: "Scheduled",
    PUBLISHED: "Published",
    UNPUBLISHED: "Offline",
  };
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-grey-200 bg-white p-4 shadow-card">
      <p className="text-sm">
        Status: <strong>{label[status] ?? status}</strong>
        {status === "SCHEDULED" && publishAt && <> for {publishAt.replace("T", " ")} (Cairo time)</>}
      </p>
      {canPublish && (
        <>
          <div className="flex flex-wrap gap-2">
            {status !== "PUBLISHED" && (
              <button
                type="button"
                className={primaryButton}
                disabled={r.pending}
                onClick={() => r.run(() => articleStatusAction(id, "publish"))}
              >
                Publish now
              </button>
            )}
            {(status === "PUBLISHED" || status === "SCHEDULED") && (
              <button
                type="button"
                className={secondaryButton}
                disabled={r.pending}
                onClick={() => r.run(() => articleStatusAction(id, "unpublish"))}
              >
                Take offline
              </button>
            )}
          </div>
          <label className="flex flex-col gap-1">
            <span className={labelText}>Or publish at (Cairo time)</span>
            <input
              type="datetime-local"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
              className={inputClass}
            />
          </label>
          <button
            type="button"
            className={secondaryButton}
            disabled={r.pending || !when}
            onClick={() => r.run(() => articleStatusAction(id, "schedule", when))}
          >
            Schedule
          </button>
          <button
            type="button"
            className={dangerButton}
            disabled={r.pending}
            onClick={() => confirm("Delete this article?") && r.run(() => deleteArticleAction(id))}
          >
            Delete article
          </button>
        </>
      )}
      <Message state={r.state} />
    </div>
  );
}

/** "New article": creates an empty draft and opens its editor, where the title and everything else are written. */
export function NewArticleForm() {
  const [state, action, pending] = useActionState(createArticleAction, idle);
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <button type="submit" disabled={pending} className={primaryButton}>
        <Plus aria-hidden className="size-4" />
        {pending ? "Creating…" : "New article"}
      </button>
      <Message state={state} />
    </form>
  );
}

export function NewLegalPageForm() {
  const [state, action, pending] = useActionState(createLegalPageAction, idle);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1">
        <span className={labelText}>New legal page (English title)</span>
        <input name="title" required maxLength={200} className={`${inputClass} w-72`} />
      </label>
      <button type="submit" disabled={pending} className={secondaryButton}>
        Add legal page
      </button>
      <Message state={state} />
    </form>
  );
}
