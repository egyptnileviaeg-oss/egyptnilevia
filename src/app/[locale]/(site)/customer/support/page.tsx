import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { momentLabel, panel, PortalTitle, TicketStatus } from "@/components/customer/portal-ui";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import type { Messages } from "@/i18n/messages/en";
import { requireCustomer } from "@/server/modules/auth/session";
import { listMyTickets } from "@/server/modules/customer";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getMessages();
  return { title: t.portal.support.title, robots: { index: false, follow: false } };
}

export default async function SupportPage() {
  const { locale, t } = await getMessages();
  const s = t.portal.support;
  return (
    <>
      <PortalTitle
        title={s.title}
        intro={s.intro}
        action={<ButtonLink href={`/${locale}/customer/support/new`}>{s.new}</ButtonLink>}
      />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Tickets locale={locale} t={t} />
      </Suspense>
    </>
  );
}

async function Tickets({ locale, t }: { locale: Locale; t: Messages }) {
  const { user } = await requireCustomer(locale, `/${locale}/customer/support`);
  const rows = await listMyTickets(user.id);
  const s = t.portal.support;
  if (rows.length === 0) return <p className={`${panel} text-grey-700`}>{s.none}</p>;
  return (
    <ul className={`${panel} divide-y divide-grey-200 !py-2`}>
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="min-w-0">
            <Link
              href={`/${locale}/customer/support/${r.reference}`}
              className="font-medium text-navy-900 underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {r.subject}
            </Link>
            <p className="mt-1 text-sm text-grey-500">
              <bdi className="font-mono">{r.reference}</bdi> ·{" "}
              {s.kinds[r.kind as keyof typeof s.kinds] ?? r.kind} · {momentLabel(r.lastMessageAt, locale)}
            </p>
          </div>
          <TicketStatus
            status={r.status}
            label={s.statuses[r.status as keyof typeof s.statuses] ?? r.status}
          />
        </li>
      ))}
    </ul>
  );
}
