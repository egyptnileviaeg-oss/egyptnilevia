import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { seoOverview } from "@/server/modules/seo/overview";
import { NoAccess } from "../NoAccess";
import { inlineLink, PageHeader, tableWrap, td, th } from "../ui";

export const metadata: Metadata = { title: "SEO overview" };

const card = "rounded-2xl border border-admin-line bg-white p-5 shadow-card";

export default async function SeoPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "seo:view")) return <NoAccess />;
  const o = await seoOverview(actor);
  const stats: [string, string | number][] = [
    ["Published texts checked", o.checked],
    ["Texts to improve", new Set(o.issues.map((i) => i.href + i.locale)).size],
    ["Photos without alt text", `${o.imagesWithoutAltCount} of ${o.images}`],
    ["Active redirects", o.redirects],
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="SEO overview"
        description={
          <>
            What search engines see: missing, duplicate or too long titles and descriptions, target phrases missing from
            titles and photos without alternative text. The website publishes its{" "}
            <a href="/sitemap.xml" target="_blank" className={inlineLink}>
              sitemap
            </a>{" "}
            and{" "}
            <a href="/robots.txt" target="_blank" className={inlineLink}>
              robots.txt
            </a>{" "}
            automatically. Manage moved addresses in the{" "}
            <Link href="/dashboard/seo/redirects" className={inlineLink}>
              Redirect Manager
            </Link>
            .
          </>
        }
      />
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className={card}>
            <dt className="text-sm text-admin-muted">{label}</dt>
            <dd className="mt-1 font-display text-3xl text-admin-900">{value}</dd>
          </div>
        ))}
      </dl>
      <details className={card}>
        <summary className="cursor-pointer text-lg font-semibold text-admin-900">
          Search settings per page ({o.items.length})
        </summary>
        <p className="mt-1 text-sm text-admin-muted">
          Target phrase, search title and description, social share texts, canonical address and noindex for each language.
        </p>
        <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {o.items.map((i) => (
            <li key={`${i.entityType}:${i.id}`}>
              <Link href={`/dashboard/seo/settings/${i.entityType}/${i.id}`} className={inlineLink}>
                {i.name}
              </Link>{" "}
              <span className="text-admin-muted">
                · {i.kind} · {i.languages} lang.
              </span>
            </li>
          ))}
        </ul>
      </details>
      <section aria-labelledby="seo-issues" className="flex flex-col gap-3">
        <h2 id="seo-issues" className="text-lg font-semibold text-admin-900">
          Texts to improve
        </h2>
        {o.issues.length === 0 ? (
          <p className={`${card} flex items-center gap-2 text-sm`}>
            <CheckCircle2 aria-hidden className="size-5 text-success-600" /> Every published text has a description and a
            short enough title.
          </p>
        ) : (
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className="bg-grey-50 text-grey-600">
                <tr>
                  <th className={th}>Page</th>
                  <th className={th}>Type</th>
                  <th className={th}>Language</th>
                  <th className={th}>What to fix</th>
                </tr>
              </thead>
              <tbody>
                {o.issues.slice(0, 200).map((i, n) => (
                  <tr key={n} className="border-t border-grey-200">
                    <td className={td}>
                      <Link href={i.href} className={inlineLink}>
                        {i.title}
                      </Link>
                    </td>
                    <td className={td}>{i.kind}</td>
                    <td className={`${td} uppercase`}>{i.locale}</td>
                    <td className={td}>{i.problem}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {o.imagesWithoutAltCount > 0 && (
        <section aria-labelledby="seo-alt" className={card}>
          <h2 id="seo-alt" className="text-lg font-semibold text-admin-900">
            Photos without alternative text
          </h2>
          <p className="mt-1 text-sm text-admin-muted">
            Alternative text describes a photo for screen readers and image search. Add it in the{" "}
            <Link href="/dashboard/media" className={inlineLink}>
              Media Library
            </Link>
            .
          </p>
          <ul className="mt-3 flex flex-wrap gap-2 text-sm">
            {o.imagesWithoutAlt.map((m) => (
              <li key={m.id} className="rounded-full bg-admin-soft px-3 py-1 text-admin-ink">
                {m.name}
              </li>
            ))}
            {o.imagesWithoutAltCount > o.imagesWithoutAlt.length && (
              <li className="px-2 py-1 text-admin-muted">and {o.imagesWithoutAltCount - o.imagesWithoutAlt.length} more</li>
            )}
          </ul>
        </section>
      )}
    </div>
  );
}
