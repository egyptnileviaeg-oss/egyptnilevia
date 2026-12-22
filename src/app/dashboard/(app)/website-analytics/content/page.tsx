import type { Metadata } from "next";
import Link from "next/link";
import { PAGE_TYPES } from "@/server/modules/analytics/pages";
import { contentReport, filterParams, pageOptions, readFilters, SORTS, type Sort } from "@/server/modules/analytics/reports";
import { requireStaff } from "@/server/modules/auth/session";
import { cairoDate, cairoTime } from "@/server/modules/booking/time";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { FilterTabs, inlineLink, PageHeader, secondaryLink, str, tableWrap, td, th } from "../../ui";
import { AnalyticsFilters } from "../AnalyticsFilters";
import { address, BASE, filterFields, Languages, num } from "../parts";

export const metadata: Metadata = { title: "Content report" };

const PER_PAGE = 50;

/** Every page of the website with its views, including pages nobody opened. */
export default async function ContentReportPage({ searchParams }: PageProps<"/dashboard/website-analytics/content">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "analytics:view")) return <NoAccess />;
  const sp = await searchParams;
  const f = readFilters(sp);
  const asked = str(sp.sort);
  const sort: Sort = asked && Object.hasOwn(SORTS, asked) ? (asked as Sort) : "most";
  const rows = await contentReport(actor, f, sort);
  const params = { ...filterParams(f), sort: sort === "most" ? undefined : sort };
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(str(sp.page_no)) || 1));
  const path = `${BASE}/content`;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Content report"
        description="Views of every page in the chosen period, including published pages that nobody opened."
        actions={
          <>
            <Link href={address(BASE, filterParams(f))} className={secondaryLink}>
              Back to analytics
            </Link>
            <a href={address("/api/dashboard/website-analytics", params)} className={secondaryLink}>
              Download CSV
            </a>
          </>
        }
      />
      <AnalyticsFilters
        key={JSON.stringify(params)}
        base={path}
        fields={filterFields(f, pageOptions(rows))}
        from={f.from}
        to={f.to}
        today={cairoDate(new Date())}
        keep={{ sort: params.sort }}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          label="Sort"
          base={path}
          param="sort"
          current={sort}
          options={(Object.keys(SORTS) as Sort[]).map((s) => ({ value: s, label: SORTS[s] }))}
          keep={filterParams(f)}
        />
        <p className="text-sm text-grey-500">
          {num(rows.length)} pages, {f.from} to {f.to}
        </p>
      </div>
      <div className={tableWrap} tabIndex={0} role="region" aria-label="Views by page">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className={th}>Title</th>
              <th className={th}>Content type</th>
              <th className={`${th} text-end`}>Page views</th>
              <th className={`${th} text-end`}>Unique visitors</th>
              <th className={th}>Languages</th>
              <th className={th}>Last viewed</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((r) => (
              <tr key={r.pageKey}>
                <td className={`${td} min-w-56`}>
                  <Link href={address(BASE, { ...filterParams(f), page: r.pageKey })} className={inlineLink}>
                    {r.title}
                  </Link>
                  {!r.published && <span className="ms-2 text-xs text-grey-500">Not published now</span>}
                </td>
                <td className={`${td} whitespace-nowrap`}>{PAGE_TYPES[r.type]}</td>
                <td className={`${td} text-end font-medium tabular-nums`}>{num(r.views)}</td>
                <td className={`${td} text-end tabular-nums`}>{num(r.visitors)}</td>
                <td className={td}>
                  <Languages rows={r.languages} />
                </td>
                <td className={`${td} whitespace-nowrap tabular-nums`}>
                  {r.lastAt ? `${cairoDate(r.lastAt)} ${cairoTime(r.lastAt)}` : <span className="text-grey-500">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-4 text-sm text-grey-500">No pages match these filters.</p>}
      </div>
      <PagerWithName base={path} page={page} pages={pages} params={params} />
    </div>
  );
}

/** `page` already names the page filter here, so the list position uses `page_no`. */
function PagerWithName({ base, page, pages, params }: { base: string; page: number; pages: number; params: Record<string, string | undefined> }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex items-center justify-end gap-2 text-[0.84rem]">
      <span className="me-2 text-grey-500">
        Page {page} of {pages}
      </span>
      {page > 1 && (
        <Link href={address(base, { ...params, page_no: String(page - 1) })} className={secondaryLink}>
          Previous
        </Link>
      )}
      {page < pages && (
        <Link href={address(base, { ...params, page_no: String(page + 1) })} className={secondaryLink}>
          Next
        </Link>
      )}
    </nav>
  );
}
