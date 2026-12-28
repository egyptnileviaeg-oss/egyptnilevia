import type { Metadata } from "next";
import Link from "next/link";
import { listReviewsForStaff } from "@/server/modules/admin/reviews";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { when } from "../enquiries/labels";
import { NoAccess } from "../NoAccess";
import { FilterTabs, inlineLink, PageHeader, Pager, str } from "../ui";
import { ReviewActions } from "./ReviewActions";

export const metadata: Metadata = { title: "Reviews" };

const LABEL: Record<string, string> = {
  PENDING: "Waiting",
  APPROVED: "Published",
  REJECTED: "Rejected",
  HIDDEN: "Hidden",
};

export default async function ReviewsPage({ searchParams }: PageProps<"/dashboard/reviews">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "review:view")) return <NoAccess />;
  const sp = await searchParams;
  const list = await listReviewsForStaff(actor, { status: str(sp.status), page: Number(sp.page) || 1 });
  const canModerate = hasPermission(actor.permissions, "review:approve");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reviews"
        description="Reviews come from the open form on the website and from customers with a completed trip. Only published reviews appear on the website."
      />
      <FilterTabs
        label="Filter by status"
        base="/dashboard/reviews"
        param="status"
        current={list.status === "PENDING" ? undefined : list.status}
        options={[
          { value: undefined, label: LABEL.PENDING, count: list.counts.PENDING },
          ...(["APPROVED", "REJECTED", "HIDDEN"] as const).map((s) => ({
            value: s,
            label: LABEL[s],
            count: list.counts[s],
          })),
        ]}
      />
      <ul className="flex flex-col gap-4">
        {list.rows.map((r) => (
          <li
            key={r.id}
            className="flex flex-col gap-3 rounded-xl border border-grey-200 bg-white p-5 shadow-card"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-medium text-admin-900">
                <span aria-label={`${r.rating} out of 5 stars`}>
                  {"★".repeat(r.rating)}
                  {"☆".repeat(5 - r.rating)}
                </span>{" "}
                {r.title}
              </p>
              <p className="text-sm text-grey-500">
                {r.displayName}
                {r.country ? `, ${r.country}` : ""} · {r.locale.toUpperCase()} · {when.format(r.createdAt)}
              </p>
            </div>
            <p
              className="text-sm whitespace-pre-line"
              lang={r.locale}
              dir={r.locale === "ar" ? "rtl" : undefined}
            >
              {r.body}
            </p>
            <p className="text-sm text-grey-500">
              {r.product} ·{" "}
              {!r.bookingId ? (
                <>
                  <span>No booking linked</span>
                  {r.email && (
                    <>
                      {" "}
                      ·{" "}
                      <a href={`mailto:${r.email}`} className={inlineLink}>
                        {r.email}
                      </a>
                    </>
                  )}
                </>
              ) : hasPermission(actor.permissions, "booking:view") ? (
                <Link href={`/dashboard/bookings/${r.bookingId}`} className={`${inlineLink} font-mono`}>
                  {r.reference}
                </Link>
              ) : (
                <span className="font-mono">{r.reference}</span>
              )}
              {r.rejectionReason && ` · Rejected: ${r.rejectionReason}`}
            </p>
            {canModerate && r.status !== "REJECTED" && <ReviewActions id={r.id} status={r.status} />}
          </li>
        ))}
      </ul>
      {list.rows.length === 0 && <p className="text-grey-500">No reviews here.</p>}
      <Pager
        base="/dashboard/reviews"
        page={list.page}
        pages={list.pages}
        params={{ status: str(sp.status) }}
      />
    </div>
  );
}
