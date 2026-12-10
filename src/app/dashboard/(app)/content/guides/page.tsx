import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, CheckCircle2, FilePen, Star } from "lucide-react";
import { StatusPill, type StatusTone } from "@/components/ui/States";
import { requireStaff } from "@/server/modules/auth/session";
import { guideOptions, listGuides } from "@/server/modules/cms/guides";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { RowMenu, type RowMenuItem } from "../../RowMenu";
import { FilterTabs, inlineLink, PageHeader, primaryLink, SearchForm, secondaryLink, StatTile, str, tableWrap, td, th } from "../../ui";
import { guideStatusAction } from "./actions";
import { NewGuideForm } from "./NewGuideForm";

export const metadata: Metadata = { title: "Travel Guides" };

const TONE: Record<string, StatusTone> = { DRAFT: "neutral", PUBLISHED: "success", UNPUBLISHED: "warning", SCHEDULED: "info", ARCHIVED: "danger" };
const LABEL: Record<string, string> = { DRAFT: "Draft", PUBLISHED: "Published", UNPUBLISHED: "Hidden", SCHEDULED: "Scheduled", ARCHIVED: "Archived" };

export default async function GuidesPage({ searchParams }: PageProps<"/dashboard/content/guides">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "content:view")) return <NoAccess />;
  const sp = await searchParams;
  const q = str(sp.q)?.trim().slice(0, 100);
  const filter = str(sp.status);
  const [data, options] = await Promise.all([
    listGuides(actor, {
      q,
      status: filter === "featured" ? undefined : filter,
      featured: filter === "featured",
      lang: str(sp.lang),
    }),
    guideOptions(actor),
  ]);
  const canEdit = hasPermission(actor.permissions, "content:edit");
  const canPublish = hasPermission(actor.permissions, "content:publish");
  const available = options.destinations.filter((d) => !d.guideId);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Travel Guides"
        description="Manage destination stories, city information, photography and travel inspiration. Each guide belongs to one existing destination and is public only when the guide and that language are published."
        actions={
          <>
            <Link href="/en/travel-guide" target="_blank" className={secondaryLink}>
              Preview website
            </Link>
            <Link href="/dashboard/destinations" className={secondaryLink}>
              Manage destinations
            </Link>
            {canEdit && (
              <a href="#new-guide" className={primaryLink}>
                Add new guide
              </a>
            )}
          </>
        }
      />
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Total guides" value={data.counts.total} icon={BookOpen} tone="blue" />
        <StatTile label="Published" value={data.counts.published} icon={CheckCircle2} tone="teal" />
        <StatTile label="Drafts and hidden" value={data.counts.drafts} icon={FilePen} tone="violet" />
        <StatTile label="Destinations without a guide" value={available.length} icon={Star} tone="blue" />
      </dl>
      <div className="flex flex-wrap items-start gap-3">
        <FilterTabs
          label="Filter by status"
          base="/dashboard/content/guides"
          param="status"
          current={filter}
          keep={{ q, lang: str(sp.lang) }}
          options={[
            { value: undefined, label: "All guides" },
            { value: "PUBLISHED", label: "Published" },
            { value: "DRAFT", label: "Draft" },
            { value: "UNPUBLISHED", label: "Hidden" },
            { value: "ARCHIVED", label: "Archived", count: data.counts.archived },
            { value: "featured", label: "Featured" },
          ]}
        />
        <FilterTabs
          label="Filter by language"
          base="/dashboard/content/guides"
          param="lang"
          current={str(sp.lang)}
          keep={{ q, status: filter }}
          options={[{ value: undefined, label: "Any language" }, ...["en", "ar", "de", "es", "fr", "it", "pt", "ru", "tr", "zh"].map((l) => ({ value: l, label: l.toUpperCase() }))]}
        />
        <SearchForm action="/dashboard/content/guides" value={q} label="Search by city" hidden={{ status: filter, lang: str(sp.lang) }} />
      </div>
      {data.rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-admin-line bg-white p-8 text-center text-grey-500">
          {q || filter ? "No guides match these filters." : "No city guides yet. Create the first one below from an existing destination."}
        </p>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={th}>City</th>
                <th className={th}>Address</th>
                <th className={th}>Languages</th>
                <th className={th}>Featured</th>
                <th className={th}>Status</th>
                <th className={th}>Updated</th>
                <th className={th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((g) => {
                const items: RowMenuItem[] = [
                  { id: "edit", label: "Edit", href: `/dashboard/content/guides/${g.id}` },
                  { id: "preview", label: "Preview", href: `/dashboard/content/guides/${g.id}/preview` },
                ];
                if (canPublish) {
                  if (g.status === "ARCHIVED")
                    items.push(
                      { id: "restore", label: "Restore as draft" },
                      { id: "delete", label: "Delete guide", danger: true, confirm: { title: `Delete the ${g.city} guide?`, message: "Only the guide is deleted. The destination, its tours and the photos stay.", label: "Delete" } },
                    );
                  else
                    items.push(
                      g.status === "PUBLISHED" ? { id: "unpublish", label: "Unpublish (all languages)" } : { id: "publish", label: "Publish guide" },
                      { id: "archive", label: "Archive", danger: true, confirm: { title: `Archive the ${g.city} guide?`, message: "It disappears from the website. You can restore it later.", label: "Archive" } },
                    );
                }
                return (
                  <tr key={g.id}>
                    <td className={td}>
                      <Link href={`/dashboard/content/guides/${g.id}`} className="flex items-center gap-3 font-medium text-admin-900 hover:text-admin-teal-ink">
                        {g.thumb ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={g.thumb} alt="" className="size-10 rounded-lg object-cover" />
                        ) : (
                          <span className="grid size-10 place-items-center rounded-lg bg-admin-soft text-admin-royal">
                            <BookOpen aria-hidden className="size-4" />
                          </span>
                        )}
                        {g.city}
                      </Link>
                    </td>
                    <td className={`${td} text-grey-500`}>/travel-guide/{g.enSlug}</td>
                    <td className={td}>
                      <span className="flex flex-wrap gap-1">
                        {g.languages.map((l) => (
                          <span
                            key={l.locale}
                            title={l.published ? "Published" : "Draft"}
                            className={`rounded px-1.5 py-0.5 text-[0.7rem] font-semibold uppercase ${l.published ? "bg-admin-mint text-admin-teal-ink" : "bg-grey-100 text-grey-500"}`}
                          >
                            {l.locale}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className={td}>{g.isFeatured ? <Star aria-label="Featured" className="size-4 fill-admin-gold text-admin-gold" /> : <span className="text-grey-400">—</span>}</td>
                    <td className={td}>
                      <StatusPill tone={TONE[g.status] ?? "neutral"}>{LABEL[g.status] ?? g.status}</StatusPill>
                    </td>
                    <td className={`${td} whitespace-nowrap text-grey-500`}>{g.updatedAt.slice(0, 10)}</td>
                    <td className={`${td} text-end`}>
                      <RowMenu label={`Actions for ${g.city}`} action={guideStatusAction.bind(null, g.id)} items={items} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {canEdit && (
        <section id="new-guide" aria-labelledby="new-guide-title" className="scroll-mt-24 rounded-2xl border border-admin-line bg-white p-5 shadow-card">
          <h2 id="new-guide-title" className="text-lg font-semibold text-admin-900">
            Create a travel guide
          </h2>
          <p className="mt-1 text-sm text-[#5a6b80]">
            Connect the guide to an existing destination: no second city is created. A city that is not listed can be added under{" "}
            <Link href="/dashboard/destinations" className={inlineLink}>
              Destinations
            </Link>{" "}
            first.
          </p>
          <NewGuideForm destinations={available} autoFocus={str(sp.new) === "1"} />
        </section>
      )}
    </div>
  );
}
