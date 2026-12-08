import type { Metadata } from "next";
import Link from "next/link";
import { localeInfo, locales } from "@/i18n/config";
import { requireStaff } from "@/server/modules/auth/session";
import { contentQuality, translationOverview, TYPE_LABEL } from "@/server/modules/cms/translations";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { TranslationFiles } from "./TranslationFiles";
import { inlineLink, PageHeader, str, tableWrap, td, th } from "../../ui";

export const metadata: Metadata = { title: "Languages & translations" };
const STATE = { draft: "Draft", missing: "Missing", published: "Published" } as const;

export default async function TranslationsPage({
  searchParams,
}: PageProps<"/dashboard/settings/translations">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "translation:view")) return <NoAccess />;
  const sp = await searchParams;
  const filter = { type: str(sp.type), locale: str(sp.locale), state: str(sp.state) };
  const [data, issues] = await Promise.all([
    translationOverview(actor, filter),
    hasPermission(actor.permissions, "content:view") ? contentQuality(actor) : Promise.resolve([]),
  ]);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Languages & translations"
        description="How complete each language is. Only published texts count; drafts and missing texts are never shown on the website as if they were complete. In a language that is not ready, a page shows a notice and the English text."
      />
      <section aria-labelledby="t-summary" className="flex flex-col gap-3">
        <h2 id="t-summary" className="text-lg font-semibold text-admin-900">
          Completeness
        </h2>
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className="text-grey-600 bg-grey-50">
              <tr>
                <th className={th}>Content</th>
                {locales.map((l) => (
                  <th key={l} className={th}>
                    {localeInfo[l].englishName}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-grey-200 font-medium">
                <td className={td}>All ({data.total} items)</td>
                {locales.map((l) => (
                  <td key={l} className={td}>
                    {data.totals[l]}%
                  </td>
                ))}
              </tr>
              {data.summary.map((s) => (
                <tr key={s.type} className="border-t border-grey-200">
                  <td className={td}>
                    <Link href={`/dashboard/settings/translations?type=${s.type}`} className={inlineLink}>
                      {s.label}
                    </Link>
                  </td>
                  {locales.map((l) => (
                    <td key={l} className={`${td} ${s.published[l] < s.total ? "text-warning-600" : ""}`}>
                      {s.published[l]} / {s.total}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="t-files" className="flex flex-col gap-3">
        <h2 id="t-files" className="text-lg font-semibold text-admin-900">
          Export and import
        </h2>
        <TranslationFiles canImport={hasPermission(actor.permissions, "translation:edit")} />
      </section>
      <section aria-labelledby="t-todo" className="flex flex-col gap-3">
        <h2 id="t-todo" className="text-lg font-semibold text-admin-900">
          Still to do
        </h2>
        <form method="get" className="flex flex-wrap items-end gap-2 text-sm">
          <label className="flex flex-col gap-1">
            Content
            <select
              name="type"
              defaultValue={filter.type ?? ""}
              className="h-9 rounded-md border border-grey-300 px-2"
            >
              <option value="">All</option>
              {Object.entries(TYPE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            Language
            <select
              name="locale"
              defaultValue={filter.locale ?? ""}
              className="h-9 rounded-md border border-grey-300 px-2"
            >
              <option value="">All</option>
              {locales.map((l) => (
                <option key={l} value={l}>
                  {localeInfo[l].englishName}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            State
            <select
              name="state"
              defaultValue={filter.state ?? ""}
              className="h-9 rounded-md border border-grey-300 px-2"
            >
              <option value="">Missing or draft</option>
              <option value="missing">Missing</option>
              <option value="draft">Draft</option>
            </select>
          </label>
          <button type="submit" className="h-9 rounded-md border border-admin-900 px-3">
            Filter
          </button>
        </form>
        {data.todo.length === 0 ? (
          <p className="text-success-600">Nothing missing for this filter.</p>
        ) : (
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className="text-grey-600 bg-grey-50">
                <tr>
                  <th className={th}>Item</th>
                  <th className={th}>Content</th>
                  <th className={th}>Language</th>
                  <th className={th}>State</th>
                </tr>
              </thead>
              <tbody>
                {data.todo.map((r) => (
                  <tr key={`${r.id}-${r.locale}`} className="border-t border-grey-200">
                    <td className={td}>
                      <Link href={r.href} className={inlineLink}>
                        {r.name}
                      </Link>
                    </td>
                    <td className={td}>{r.typeLabel}</td>
                    <td className={td}>{localeInfo[r.locale].englishName}</td>
                    <td className={td}>{STATE[r.state]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {issues.length > 0 && (
        <section aria-labelledby="t-quality" className="flex flex-col gap-3">
          <h2 id="t-quality" className="text-lg font-semibold text-admin-900">
            Content quality
          </h2>
          <ul className="flex flex-col gap-1 text-sm">
            {issues.map((i, n) => (
              <li key={n}>
                <Link href={i.href} className={inlineLink}>
                  {i.text}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
