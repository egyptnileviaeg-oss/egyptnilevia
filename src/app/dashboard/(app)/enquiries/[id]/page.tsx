import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/modules/auth/session";
import { ENQUIRY_STATUSES, enquiryHandlers, getEnquiry } from "@/server/modules/enquiries";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { assignEnquiryAction, setEnquiryStatusAction } from "../../actions";
import { AssignForm } from "../../bookings/BookingEdit";
import { NoAccess } from "../../NoAccess";
import { STATUS_LABEL, TYPE_LABEL, when } from "../labels";
import { NoteForm } from "../NoteForm";

export const metadata: Metadata = { title: "Enquiry" };

const DATA_LABELS: Record<string, string> = {
  destinations: "Destinations",
  interests: "Interests",
  arrivalDate: "Arrival date",
  flexibleDates: "Flexible dates",
  nights: "Nights",
  adults: "Adults",
  children: "Children",
  infants: "Infants",
  travellerStyle: "Travelling as",
  comfort: "Accommodation",
  pace: "Pace",
  budget: "Budget per person (USD)",
  occasion: "Occasion",
  accessibility: "Accessibility or dietary needs",
};

const show = (v: unknown) =>
  Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v);

export default async function EnquiryPage({ params }: PageProps<"/dashboard/enquiries/[id]">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "enquiry:view")) return <NoAccess />;
  const { id } = await params;
  const e = await getEnquiry(actor, id);
  if (!e) notFound();
  const canEdit = hasPermission(actor.permissions, "enquiry:edit");
  const data =
    e.data && typeof e.data === "object" && !Array.isArray(e.data)
      ? Object.entries(e.data).filter(
          ([, v]) => v !== null && v !== "" && !(Array.isArray(v) && v.length === 0),
        )
      : [];
  const facts: [string, string | null][] = [
    ["Received (Cairo)", when.format(e.createdAt)],
    ["Type", TYPE_LABEL[e.type]],
    ["Email", e.email],
    ["Phone", e.phone],
    ["Country", e.country],
    ["Preferred reply", e.preferredContact],
    ["Language", e.locale.toUpperCase()],
    ["Product", e.product ? `${e.product.code} (${e.product.type.toLowerCase()})` : null],
    ["Sent from", e.sourcePage],
    ["Consent recorded", when.format(e.consentAt)],
    ["Handled by", e.assignedName],
  ];
  const canAssign = hasPermission(actor.permissions, "enquiry:assign");
  const canConvert =
    hasPermission(actor.permissions, "enquiry:convert") &&
    hasPermission(actor.permissions, "booking:create") &&
    !e.converted;
  const handlers = canAssign ? await enquiryHandlers(actor) : [];
  return (
    <div className="flex flex-col gap-6">
      <Link href="/dashboard/enquiries" className="text-sm text-blue-600 hover:underline">
        ← All enquiries
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-admin-900">
            {e.subject ?? `${TYPE_LABEL[e.type]} from ${e.name}`}
          </h1>
          <p className="mt-1 text-grey-500">{e.name}</p>
        </div>
        {canEdit ? (
          <form action={setEnquiryStatusAction} className="flex items-end gap-2">
            <input type="hidden" name="id" value={e.id} />
            <label className="flex flex-col gap-1 text-sm">
              Status
              <select
                name="status"
                defaultValue={e.status}
                className="rounded-md border border-grey-300 px-2.5 py-2"
              >
                {ENQUIRY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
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
          <p className="text-sm">Status: {STATUS_LABEL[e.status]}</p>
        )}
      </div>
      {(canAssign || canConvert || e.converted) && (
        <section
          aria-label="Handling"
          className="flex flex-wrap items-end gap-6 rounded-xl border border-grey-200 bg-white p-5 shadow-card"
        >
          {canAssign && (
            <AssignForm
              key={e.assignedToId ?? "none"}
              id={e.id}
              current={e.assignedToId}
              staff={handlers}
              assign={assignEnquiryAction}
            />
          )}
          {e.converted ? (
            <p className="text-sm">
              Converted to booking{" "}
              <Link
                href={`/dashboard/bookings/${e.converted.id}`}
                className="font-mono text-blue-600 hover:underline"
              >
                {e.converted.reference}
              </Link>
            </p>
          ) : (
            canConvert && (
              <Link
                href={`/dashboard/bookings/new?enquiry=${e.id}`}
                className="inline-flex h-10 items-center rounded-md bg-admin-900 px-4 text-sm font-medium text-white hover:bg-admin-800"
              >
                Create a booking from this enquiry
              </Link>
            )
          )}
        </section>
      )}
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <section className="rounded-xl border border-grey-200 bg-white p-5 shadow-card">
          {e.message && <p className="whitespace-pre-line text-charcoal-900">{e.message}</p>}
          {data.length > 0 && (
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              {data.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-sm text-grey-500">{DATA_LABELS[k] ?? k}</dt>
                  <dd>{show(v)}</dd>
                </div>
              ))}
            </dl>
          )}
          <a
            href={`mailto:${e.email}`}
            className="mt-6 inline-block rounded-md bg-admin-900 px-4 py-2 text-sm text-white"
          >
            Reply by email
          </a>
        </section>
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
      </div>
      <section className="rounded-xl border border-grey-200 bg-white p-5 shadow-card">
        <h2 className="font-semibold text-admin-900">Internal notes</h2>
        <ul className="mt-3 space-y-3">
          {e.notes.map((n) => (
            <li key={n.id} className="border-s-2 border-grey-200 ps-3 text-sm">
              <p className="whitespace-pre-line">{n.body}</p>
              <p className="mt-1 text-grey-500">
                {n.author}, {when.format(n.createdAt)}
              </p>
            </li>
          ))}
        </ul>
        {e.notes.length === 0 && (
          <p className="mt-2 text-sm text-grey-500">No notes yet. Customers never see notes.</p>
        )}
        {canEdit && (
          <div className="mt-5">
            <NoteForm id={e.id} />
          </div>
        )}
      </section>
    </div>
  );
}
