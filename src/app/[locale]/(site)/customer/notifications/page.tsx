import type { Metadata } from "next";
import { Suspense } from "react";
import { markAllNotificationsAction, markNotificationAction } from "../actions";
import { momentLabel, panel, PortalTitle } from "@/components/customer/portal-ui";
import { LinkPagination } from "@/components/public/Pagination";
import { Skeleton, StatusPill } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { requireCustomer } from "@/server/modules/auth/session";
import { listMyNotifications } from "@/server/modules/customer";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.portal.notifications.title, robots: { index: false, follow: false } };
}

export default async function NotificationsPage({
  searchParams,
}: PageProps<"/[locale]/customer/notifications">) {
  const { locale, t } = await getMessages();
  return (
    <>
      <PortalTitle title={t.portal.notifications.title} intro={t.portal.notifications.intro} />
      <Suspense fallback={<Skeleton className="h-80 w-full" />}>
        <List locale={locale} t={t} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function List({
  locale,
  t,
  searchParams,
}: {
  locale: Locale;
  t: Messages;
  searchParams: PageProps<"/[locale]/customer/notifications">["searchParams"];
}) {
  const sp = await searchParams;
  const { user } = await requireCustomer(locale, `/${locale}/customer/notifications`);
  const page = Number(typeof sp.page === "string" ? sp.page : 1) || 1;
  const { rows, pages } = await listMyNotifications(user.id, page);
  const n = t.portal.notifications;
  if (rows.length === 0) return <p className={`${panel} text-grey-700`}>{n.none}</p>;
  return (
    <div className={panel}>
      {rows.some((r) => !r.readAt) && (
        <form action={markAllNotificationsAction} className="mb-4 flex justify-end">
          <input type="hidden" name="locale" value={locale} />
          <button type="submit" className="text-sm font-medium text-navy-900 underline underline-offset-2">
            {n.markAll}
          </button>
        </form>
      )}
      <ul className="divide-y divide-grey-200">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <p className={r.readAt ? "text-grey-700" : "font-medium text-charcoal-900"}>
                {!r.readAt && (
                  <span className="me-2 align-middle">
                    <StatusPill tone="info">{n.new}</StatusPill>
                  </span>
                )}
                {interpolate(
                  n.types[r.type as keyof Messages["portal"]["notifications"]["types"]] ?? r.type,
                  {
                    subject: r.title,
                  },
                )}
              </p>
              <p className="mt-1 text-sm text-grey-500">{momentLabel(r.createdAt, locale)}</p>
            </div>
            {r.link && (
              <form action={markNotificationAction}>
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="link" value={r.link} />
                <button
                  type="submit"
                  className="text-sm font-medium text-navy-900 underline underline-offset-2"
                >
                  {n.open}
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
      <LinkPagination
        page={page}
        total={pages}
        href={(p) => `/${locale}/customer/notifications?page=${p}`}
        labels={{
          nav: t.site.resultsPages,
          previous: t.common.previous,
          next: t.common.next,
          page: (x) => interpolate(t.common.page, { page: x, total: pages }),
        }}
      />
    </div>
  );
}
