"use client";

import type { ProductForEdit, TranslationForm } from "@/server/modules/catalog-admin/products";
import {
  areaClass,
  hintText,
  inputClass,
  labelText,
  Message,
  primaryButton,
  secondaryButton,
} from "../../form-bits";
import { SlugField } from "../../SlugField";
import { formObject, useSection } from "./use-section";

const EMPTY: TranslationForm = {
  title: "",
  slug: "",
  summary: "",
  description: "",
  included: "",
  excluded: "",
  importantInfo: "",
  requirements: "",
  meetingInfo: "",
  cancellationPolicy: "",
  seoTitle: "",
  seoDescription: "",
};

const RICH_HINT =
  "Write paragraphs separated by an empty line. Start a line with ## for a heading or - for a bullet. **bold** works too.";

export function TextsSection({
  p,
  locale,
  languageName,
  canEdit,
  canPublish,
}: {
  p: ProductForEdit;
  locale: string;
  languageName: string;
  canEdit: boolean;
  canPublish: boolean;
}) {
  const { state, pending, save } = useSection(p.id, "texts", locale);
  const t = { ...EMPTY, ...(p.translations[locale as keyof typeof p.translations] ?? {}) };
  const status = p.translations[locale as keyof typeof p.translations]?.status ?? "DRAFT";
  const editable = canEdit && (status !== "PUBLISHED" || canPublish);
  const dir = locale === "ar" ? "rtl" : "ltr";
  const field = (
    name: keyof TranslationForm,
    label: string,
    opts: { rows?: number; max: number; hint?: string; required?: boolean },
  ) => (
    <label className="flex flex-col gap-1">
      <span className={labelText}>{label}</span>
      {opts.rows ? (
        <textarea
          name={name}
          rows={opts.rows}
          maxLength={opts.max}
          defaultValue={t[name]}
          dir={dir}
          lang={locale}
          className={areaClass}
        />
      ) : (
        <input
          name={name}
          maxLength={opts.max}
          defaultValue={t[name]}
          dir={dir}
          lang={locale}
          required={opts.required}
          className={inputClass}
        />
      )}
      {opts.hint && <span className={hintText}>{opts.hint}</span>}
    </label>
  );
  return (
    <form
      key={locale}
      onSubmit={(e) => {
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        save({ ...formObject(e.currentTarget), status: submitter?.value ?? status });
      }}
      className="flex flex-col gap-4"
    >
      <p className={hintText}>
        {languageName} texts are <strong>{status === "PUBLISHED" ? "published" : "a draft"}</strong>.{" "}
        {status === "PUBLISHED"
          ? "Travellers using this language see them once the product itself is published."
          : "Travellers using this language do not see this product until these texts are published."}
      </p>
      <fieldset disabled={!editable} className="flex flex-col gap-4">
        <Part title="Basics" hint="The name, web address and the short line shown on cards.">
          {field("title", "Title", { max: 200, required: true })}
          <SlugField kind="product" id={p.id} locale={locale} defaultValue={t.slug} title={t.title} published={status === "PUBLISHED"} />
          {field("summary", "Short summary (cards and search results)", { rows: 3, max: 600 })}
        </Part>
        <Part title="Description">
          {field("description", "Description", { rows: 10, max: 20000, hint: RICH_HINT })}
        </Part>
        <Part title="Included and not included" hint="One item per line.">
          <div className="grid gap-4 md:grid-cols-2">
            {field("included", "Included", { rows: 6, max: 4000 })}
            {field("excluded", "Not included", { rows: 6, max: 4000 })}
          </div>
        </Part>
        <Part title="Practical information">
          {field("importantInfo", "Good to know", { rows: 5, max: 8000, hint: RICH_HINT })}
          {field("requirements", "Who can join (fitness, documents, clothing)", {
            rows: 4,
            max: 4000,
            hint: RICH_HINT,
          })}
          {field("meetingInfo", "Meeting point or pickup details", { rows: 3, max: 2000 })}
        </Part>
        <Part
          title="Cancellation policy"
          hint="Leave empty to show the standard policy: 48 hours for day trips, 30/15/8 days for multi-day tours."
        >
          {field("cancellationPolicy", "Cancellation policy", { rows: 4, max: 4000, hint: RICH_HINT })}
        </Part>
        <Part title="Search engines" hint="Optional. Without them the title and summary are used.">
          <div className="grid gap-4 md:grid-cols-2">
            {field("seoTitle", "Search engine title (optional)", { max: 160 })}
            {field("seoDescription", "Search engine description (optional)", { rows: 3, max: 320 })}
          </div>
        </Part>
      </fieldset>
      <Message state={state} />
      {canEdit && !editable && (
        <p className={hintText}>These texts are live. Changing them needs the right to publish.</p>
      )}
      {editable && (
        <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap gap-2 border-t border-admin-line bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
          <button type="submit" name="status" value={status} disabled={pending} className={primaryButton}>
            {pending ? "Saving…" : status === "PUBLISHED" ? "Save" : "Save as draft"}
          </button>
          {canPublish && status !== "PUBLISHED" && (
            <button
              type="submit"
              name="status"
              value="PUBLISHED"
              disabled={pending}
              className={primaryButton}
            >
              Save and publish {languageName}
            </button>
          )}
          {canPublish && status === "PUBLISHED" && (
            <button type="submit" name="status" value="DRAFT" disabled={pending} className={secondaryButton}>
              Save and hide {languageName}
            </button>
          )}
        </div>
      )}
    </form>
  );
}

/** One titled group of fields in the Texts form. */
function Part({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-admin-line bg-admin-bg/60 p-4">
      <div>
        <h2 className="text-base font-semibold text-admin-900">{title}</h2>
        {hint && <p className={hintText}>{hint}</p>}
      </div>
      {children}
    </section>
  );
}
