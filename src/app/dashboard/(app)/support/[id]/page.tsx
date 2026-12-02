import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/modules/auth/session";
import { getTicketForStaff, TICKET_STATUSES } from "@/server/modules/customer";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { setSupportStatusAction } from "../../actions";
import { when } from "../../enquiries/labels";
import { NoAccess } from "../../NoAccess";
import { TICKET_KIND_LABEL, TICKET_STATUS_LABEL } from "../labels";
import { SupportReplyForm } from "../ReplyForm";

export const metadata: Metadata = { title: "Support request" };

export default async function SupportTicketPage({ params }: PageProps<"/dashboard/support/[id]">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "support:view")) return <NoAccess />;
  const t = await getTicketForStaff(actor, (await params).id);
  if (!t) notFound();
  const canReply = hasPermission(actor.permissions, "support:reply");
  const facts: [string, string | null][] = [
    ["Reference", t.reference],
    ["Topic", TICKET_KIND_LABEL[t.kind] ?? t.kind],
    ["Customer", t.customer.name],
    ["Email", t.customer.email],
    ["Language", (t.customer.preferredLocale || t.locale).toUpperCase()],
    ["Opened (Cairo)", when.format(t.createdAt)],
  ];
  return (
    <div className="flex flex-col gap-6">
      <Link href="/dashboard/support" className="text-sm text-blue-600 hover:underline">
        ← All requests
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-admin-900">{t.subject}</h1>
          <p className="mt-1 font-mono text-grey-500">{t.reference}</p>
        </div>
        {canReply ? (
          <form action={setSupportStatusAction} className="flex items-end gap-2">
            <input type="hidden" name="id" value={t.id} />
            <label className="flex flex-col gap-1 text-sm">
              Status
              <select
                name="status"
                defaultValue={t.status}
                className="rounded-md border border-grey-300 px-2.5 py-2"
              >
                {TICKET_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TICKET_STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              className="rounded-md border border-admin-900 px-3 py-2 text-sm text-admin-900"
            >
              Update
            </button>
          </form>
        ) : (
          <p className="text-sm">Status: {TICKET_STATUS_LABEL[t.status] ?? t.status}</p>
        )}
      </div>
      {(t.kind === "CANCELLATION" || t.kind === "DELETION") && (
        <p className="rounded-lg border border-warning-600/40 bg-warning-50 p-4 text-sm text-charcoal-900">
          {t.kind === "CANCELLATION"
            ? "The customer asks to cancel. Check the cancellation policy, reply with the conditions, and cancel the booking from its page once agreed."
            : "The customer asks for their account to be deleted. Keep booking and payment records the law requires; reply once done."}
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <section className="flex flex-col gap-4">
          <ol className="flex flex-col gap-3">
            {t.messages.map((m) => (
              <li
                key={m.id}
                className={`rounded-lg border p-4 ${m.fromStaff ? "border-admin-900/20 bg-ivory-50" : "border-grey-200 bg-white"}`}
              >
                <p className="text-sm">
                  <span className="font-semibold text-admin-900">{m.author}</span>{" "}
                  <span className="text-grey-500">
                    {m.fromStaff ? "(team)" : "(customer)"} · {when.format(m.createdAt)}
                  </span>
                </p>
                <p className="mt-2 whitespace-pre-line text-charcoal-900">{m.body}</p>
              </li>
            ))}
          </ol>
          {canReply && (
            <div className="rounded-xl border border-grey-200 bg-white p-5 shadow-card">
              <SupportReplyForm id={t.id} />
            </div>
          )}
        </section>
        <section className="h-fit rounded-xl border border-grey-200 bg-white p-5 shadow-card">
          <dl className="space-y-3 text-sm">
            {facts
              .filter((f): f is [string, string] => !!f[1])
              .map(([k, v]) => (
                <div key={k}>
                  <dt className="text-grey-500">{k}</dt>
                  <dd className="break-words">{v}</dd>
                </div>
              ))}
            {t.booking && (
              <div>
                <dt className="text-grey-500">Booking</dt>
                <dd>
                  <Link
                    href={`/dashboard/bookings/${t.booking.id}`}
                    className="font-mono text-blue-600 hover:underline"
                  >
                    {t.booking.reference}
                  </Link>{" "}
                  <span className="text-grey-500">({t.booking.status.toLowerCase().replace(/_/g, " ")})</span>
                </dd>
              </div>
            )}
          </dl>
        </section>
      </div>
    </div>
  );
}
