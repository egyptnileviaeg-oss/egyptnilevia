import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCustomer } from "@/server/modules/admin/customers";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { BOOKING_STATUS_LABEL, day, usd } from "../../bookings/labels";
import { STATUS_LABEL, TYPE_LABEL, when } from "../../enquiries/labels";
import { NoAccess } from "../../NoAccess";
import { inlineLink } from "../../ui";
import { NotesForm } from "./NotesForm";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerPage({ params }: PageProps<"/dashboard/customers/[id]">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "customer:view")) return <NoAccess />;
  const c = await getCustomer(actor, (await params).id);
  if (!c) notFound();
  const canSeeBookings = hasPermission(actor.permissions, "booking:view");
  const facts: [string, string | null][] = [
    ["Email", `${c.email}${c.emailVerified ? "" : " (not verified)"}`],
    ["Phone", c.phone],
    ["Country", c.country],
    ["Language", c.preferredLocale.toUpperCase()],
    ["Account", c.status === "ACTIVE" ? "Active" : c.status.toLowerCase()],
    ["Two-step sign-in", c.twoFactorEnabled ? "On" : "Off"],
    ["News by email", c.marketing ? "Agreed" : "No"],
    ["Joined (Cairo)", when.format(c.createdAt)],
    ["Confirmed bookings value", usd(c.confirmedValue, "USD")],
  ];
  return (
    <div className="flex flex-col gap-6">
      <Link href="/dashboard/customers" className="text-sm text-blue-600 hover:underline">
        ← All customers
      </Link>
      <h1 className="text-2xl font-semibold text-admin-900">{c.name}</h1>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="flex flex-col gap-6">
          <section className="rounded-xl border border-grey-200 bg-white p-5 shadow-card">
            <h2 className="font-semibold text-admin-900">Bookings ({c.bookings.length})</h2>
            <ul className="mt-3 divide-y divide-grey-200 text-sm">
              {c.bookings.map((b) => (
                <li key={b.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span>
                    {canSeeBookings ? (
                      <Link href={`/dashboard/bookings/${b.id}`} className={`${inlineLink} font-mono`}>
                        {b.reference}
                      </Link>
                    ) : (
                      <span className="font-mono">{b.reference}</span>
                    )}{" "}
                    · {b.title} · {day(b.travelDate)}
                  </span>
                  <span className="text-grey-500">
                    {BOOKING_STATUS_LABEL[b.status]} · {usd(b.total, b.currency)}
                  </span>
                </li>
              ))}
            </ul>
            {c.bookings.length === 0 && <p className="mt-2 text-sm text-grey-500">No bookings yet.</p>}
          </section>
          <section className="rounded-xl border border-grey-200 bg-white p-5 shadow-card">
            <h2 className="font-semibold text-admin-900">Enquiries and support</h2>
            <ul className="mt-3 divide-y divide-grey-200 text-sm">
              {c.enquiries.map((e) => (
                <li key={e.id} className="py-2">
                  {hasPermission(actor.permissions, "enquiry:view") ? (
                    <Link href={`/dashboard/enquiries/${e.id}`} className={inlineLink}>
                      {e.subject ?? TYPE_LABEL[e.type]}
                    </Link>
                  ) : (
                    (e.subject ?? TYPE_LABEL[e.type])
                  )}{" "}
                  <span className="text-grey-500">
                    · {STATUS_LABEL[e.status]} · {when.format(e.createdAt)}
                  </span>
                </li>
              ))}
              {c.supportTickets.map((t) => (
                <li key={t.id} className="py-2">
                  {hasPermission(actor.permissions, "support:view") ? (
                    <Link href={`/dashboard/support/${t.id}`} className={inlineLink}>
                      {t.reference}: {t.subject}
                    </Link>
                  ) : (
                    `${t.reference}: ${t.subject}`
                  )}{" "}
                  <span className="text-grey-500">· {when.format(t.createdAt)}</span>
                </li>
              ))}
            </ul>
            {c.enquiries.length + c.supportTickets.length === 0 && (
              <p className="mt-2 text-sm text-grey-500">None.</p>
            )}
          </section>
        </div>
        <div className="flex flex-col gap-6">
          <section className="rounded-xl border border-grey-200 bg-white p-5 shadow-card">
            <dl className="space-y-3 text-sm">
              {facts
                .filter((f): f is [string, string] => !!f[1])
                .map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-grey-500">{k}</dt>
                    <dd className="break-words">{v}</dd>
                  </div>
                ))}
            </dl>
          </section>
          {hasPermission(actor.permissions, "customer:edit") ? (
            <section className="rounded-xl border border-grey-200 bg-white p-5 shadow-card">
              <NotesForm id={c.id} notes={c.staffNotes} />
            </section>
          ) : (
            c.staffNotes && (
              <section className="rounded-xl border border-grey-200 bg-white p-5 text-sm shadow-card">
                <h2 className="font-semibold text-admin-900">Staff notes</h2>
                <p className="mt-2 whitespace-pre-line">{c.staffNotes}</p>
              </section>
            )
          )}
        </div>
      </div>
    </div>
  );
}
