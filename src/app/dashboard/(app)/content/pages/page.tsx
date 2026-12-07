import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/modules/auth/session";
import { listPages } from "@/server/modules/cms/documents";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { inlineLink, PageHeader, tableWrap, td, th } from "../../ui";
import { NewLegalPageForm } from "../DocEditor";

export const metadata: Metadata = { title: "Website pages" };
const TEMPLATE: Record<string, string> = {
  ABOUT: "About",
  STANDARD: "Information",
  THEME: "Theme",
  LEGAL: "Legal",
  CONTACT: "Contact",
  LANDING: "Landing",
};
const STATUS: Record<string, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  UNPUBLISHED: "Offline",
  SCHEDULED: "Scheduled",
  ARCHIVED: "Archived",
};

export default async function PagesPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "content:view")) return <NoAccess />;
  const pages = await listPages(actor);
  const groups = [
    { title: "Main pages", rows: pages.filter((p) => p.template !== "THEME" && p.template !== "LEGAL") },
    { title: "Theme pages", rows: pages.filter((p) => p.template === "THEME") },
    { title: "Legal pages", rows: pages.filter((p) => p.template === "LEGAL") },
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Website pages"
        description="Every page whose text you can edit: About Us, Facts, How to pay, the four theme pages and the legal pages. Open a page to edit its text in each language, its photos and search settings, then publish. Legal pages show a review notice and stay out of search results until a legal review is ticked for each language."
      />
      {hasPermission(actor.permissions, "content:edit") && <NewLegalPageForm />}
      {groups.map((g) => (
        <section key={g.title} aria-label={g.title} className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-admin-900">{g.title}</h2>
          <div className={tableWrap}>
            <table className="w-full text-sm">
              <thead className="text-grey-600 bg-grey-50">
                <tr>
                  <th className={th}>Page</th>
                  <th className={th}>Type</th>
                  <th className={th}>Status</th>
                  <th className={th}>Published languages</th>
                  {g.title === "Legal pages" && <th className={th}>Legal review</th>}
                  <th className={th}>Preview</th>
                </tr>
              </thead>
              <tbody>
                {g.rows.map((p) => (
                  <tr key={p.id} className="border-t border-grey-200">
                    <td className={td}>
                      <Link href={`/dashboard/content/pages/${p.id}`} className={inlineLink}>
                        {p.title}
                      </Link>
                      {p.path && <span className="ms-2 text-grey-500">{p.path}</span>}
                    </td>
                    <td className={td}>{TEMPLATE[p.template] ?? p.template}</td>
                    <td className={td}>{STATUS[p.status] ?? p.status}</td>
                    <td className={td}>{p.languages.join(", ").toUpperCase() || "None"}</td>
                    {g.title === "Legal pages" && <td className={td}>{p.reviewed.join(", ").toUpperCase() || "Not yet"}</td>}
                    <td className={td}>
                      {p.path ? (
                        <a href={`/en${p.path}`} target="_blank" rel="noopener" className={inlineLink}>
                          View<span className="sr-only"> {p.title} on the website (new tab)</span>
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
