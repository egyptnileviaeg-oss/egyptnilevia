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
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Website pages"
        description="About, How to pay, the four theme pages and the legal pages. Legal pages show only after a legal review is recorded for each language."
      />
      {hasPermission(actor.permissions, "content:edit") && <NewLegalPageForm />}
      <div className={tableWrap}>
        <table className="w-full text-sm">
          <thead className="text-grey-600 bg-grey-50">
            <tr>
              <th className={th}>Page</th>
              <th className={th}>Type</th>
              <th className={th}>Status</th>
              <th className={th}>Live languages</th>
            </tr>
          </thead>
          <tbody>
            {pages.map((p) => (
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
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
