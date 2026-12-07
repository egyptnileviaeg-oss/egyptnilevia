import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/modules/auth/session";
import { articleFormOptions, listArticles } from "@/server/modules/cms/documents";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { inlineLink, PageHeader, tableWrap, td, th } from "../../ui";
import { StatusPill, type StatusTone } from "@/components/ui/States";
import { RowMenu } from "../../RowMenu";
import { articleRowAction } from "../doc-actions";
import { NewArticleForm } from "../DocEditor";

const TONE: Record<string, StatusTone> = {
  DRAFT: "neutral",
  PUBLISHED: "success",
  UNPUBLISHED: "warning",
  SCHEDULED: "info",
  ARCHIVED: "danger",
};

export const metadata: Metadata = { title: "Blog articles" };
const STATUS: Record<string, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  UNPUBLISHED: "Offline",
  SCHEDULED: "Scheduled",
  ARCHIVED: "Archived",
};

export default async function ArticlesPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "content:view")) return <NoAccess />;
  const [rows, options] = await Promise.all([listArticles(actor), articleFormOptions()]);
  const canPublish = hasPermission(actor.permissions, "content:publish");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Blog articles"
        description={
          <>
            Write, schedule and publish blog articles (shown at /blog). City guides live under Travel Guides. Manage{" "}
            <Link href="/dashboard/content/article-categories" className={inlineLink}>
              categories
            </Link>
            ,{" "}
            <Link href="/dashboard/content/tags" className={inlineLink}>
              tags
            </Link>{" "}
            and{" "}
            <Link href="/dashboard/content/authors" className={inlineLink}>
              authors
            </Link>
            .
          </>
        }
      />
      {hasPermission(actor.permissions, "content:edit") && <NewArticleForm categories={options.categories} />}
      {rows.length === 0 ? (
        <p className="text-grey-500">No articles yet.</p>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className="text-grey-600 bg-grey-50">
              <tr>
                <th className={th}>Title</th>
                <th className={th}>Status</th>
                <th className={th}>Live languages</th>
                <th className={th}>Published</th>
                <th className={th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="border-t border-grey-200">
                  <td className={td}>
                    <Link href={`/dashboard/content/articles/${a.id}`} className={inlineLink}>
                      {a.title}
                    </Link>
                  </td>
                  <td className={td}>
                    <StatusPill tone={TONE[a.status] ?? "neutral"}>{STATUS[a.status] ?? a.status}</StatusPill>
                  </td>
                  <td className={td}>{a.languages.join(", ").toUpperCase() || "None"}</td>
                  <td className={td}>{a.publishedAt ? a.publishedAt.toISOString().slice(0, 10) : ""}</td>
                  <td className={`${td} text-end`}>
                    <RowMenu
                      label={`Actions for ${a.title}`}
                      action={articleRowAction.bind(null, a.id)}
                      items={[
                        {
                          id: "edit",
                          label: "Edit or schedule",
                          href: `/dashboard/content/articles/${a.id}`,
                        },
                        ...(canPublish
                          ? [
                              a.status === "PUBLISHED"
                                ? { id: "unpublish", label: "Take offline" }
                                : { id: "publish", label: "Publish now" },
                              {
                                id: "delete",
                                label: "Delete",
                                danger: true,
                                confirm: {
                                  title: `Delete ${a.title}?`,
                                  message: "The article is removed from the website and this list.",
                                  label: "Delete",
                                },
                              },
                            ]
                          : []),
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
