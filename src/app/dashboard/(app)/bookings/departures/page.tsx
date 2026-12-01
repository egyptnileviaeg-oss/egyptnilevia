import type { Metadata } from "next";
import { requireStaff } from "@/server/modules/auth/session";
import { listDepartures } from "@/server/modules/catalog-admin/availability";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { DeparturesTable, PeriodForm } from "../../availability/DeparturesTable";
import { NoAccess } from "../../NoAccess";
import { PageHeader, str } from "../../ui";

export const metadata: Metadata = { title: "Upcoming departures" };

export default async function UpcomingDeparturesPage({
  searchParams,
}: PageProps<"/dashboard/bookings/departures">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "booking:view")) return <NoAccess />;
  const sp = await searchParams;
  const days = Number(sp.days) || 7;
  const onlyBooked = sp.booked !== "0" && (sp.booked === "1" || sp.from === undefined);
  const list = await listDepartures(actor, { from: str(sp.from), days, forBookings: true });
  const rows = onlyBooked ? list.rows.filter((d) => d.bookings > 0) : list.rows;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Upcoming departures"
        description={`From ${list.from} to ${list.to}, Cairo time. Open one to see its bookings.`}
      />
      <PeriodForm
        action="/dashboard/bookings/departures"
        from={list.from}
        days={days}
        onlyBooked={onlyBooked}
      />
      <DeparturesTable rows={rows} linkTo="bookings" />
    </div>
  );
}
