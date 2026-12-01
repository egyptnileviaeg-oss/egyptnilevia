import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ReplyForm } from "@/components/customer/PortalForms";
import { momentLabel, panel, PortalTitle, TextLink, TicketStatus } from "@/components/customer/portal-ui";
import { Alert } from "@/components/ui/Feedback";
import type { Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionary";
import { interpolate } from "@/i18n/format";
import { requireCustomer } from "@/server/modules/auth/session";
import { getMyTicket } from "@/server/modules/customer";

type Props = PageProps<"/[locale]/customer/support/[reference]">;

/** Checked before rendering: another customer's request answers with a real 404. */
export const instant = false;

async function load(locale: Locale, reference: string) {
  await connection();
  const { user } = await requireCustomer(
    locale,
    `/${locale}/customer/support/${encodeURIComponent(reference)}`,
  );
  return getMyTicket(user.id, reference);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getMessages();
  const ref = decodeURIComponent((await params).reference);
  return {
    title: interpolate(t.portal.support.threadTitle, { reference: ref.toUpperCase().slice(0, 20) }),
    robots: { index: false, follow: false },
  };
}

export default async function TicketPage({ params, searchParams }: Props) {
  const { locale, t } = await getMessages();
  const ticket = await load(locale, decodeURIComponent((await params).reference));
  if (!ticket) notFound();
  const sp = await searchParams;
  const s = t.portal.support;
  return (
    <article>
      <PortalTitle
        title={ticket.subject}
        intro={`${interpolate(s.threadTitle, { reference: ticket.reference })} · ${s.kinds[ticket.kind as keyof typeof s.kinds] ?? ticket.kind}`}
        action={
          <TicketStatus
            status={ticket.status}
            label={s.statuses[ticket.status as keyof typeof s.statuses] ?? ticket.status}
          />
        }
      />
      <div className="flex flex-col gap-6">
        {sp.sent === "1" && <Alert tone="success">{s.sent}</Alert>}
        {ticket.booking && (
          <p className="text-sm text-grey-700">
            {s.booking}:{" "}
            <TextLink href={`/${locale}/customer/bookings/${ticket.booking.reference}`}>
              <bdi className="font-mono">{ticket.booking.reference}</bdi>
            </TextLink>
          </p>
        )}
        <ol className="flex flex-col gap-4">
          {ticket.messages.map((m) => (
            <li
              key={m.id}
              className={`border p-5 ${m.fromStaff ? "border-navy-900/20 bg-ivory-50 sm:me-12" : "border-grey-200 bg-white sm:ms-12"}`}
            >
              <p className="text-sm">
                <span className="font-semibold text-navy-900">{m.fromStaff ? s.team : s.you}</span>{" "}
                <span className="text-grey-500">{momentLabel(m.createdAt, locale)}</span>
              </p>
              <p className="mt-2 whitespace-pre-line text-charcoal-900">{m.body}</p>
            </li>
          ))}
        </ol>
        <div className={panel}>
          {ticket.status === "CLOSED" && <p className="mb-4 text-sm text-grey-700">{s.closedNote}</p>}
          <ReplyForm locale={locale} t={s} sending={t.forms.sending} reference={ticket.reference} />
        </div>
      </div>
    </article>
  );
}
