import type { Metadata } from "next";
import { requireStaff } from "@/server/modules/auth/session";
import { listDepartures, listGlobalBlackouts } from "@/server/modules/catalog-admin/availability";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../NoAccess";
import { PageHeader, str } from "../ui";
import { DeparturesTable, PeriodForm } from "./DeparturesTable";
import { GlobalBlackouts } from "./GlobalBlackouts";

export const metadata: Metadata = { title: "Availability" };

export default async function AvailabilityPage({ searchParams }: PageProps<"/dashboard/availability">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "availability:view")) return <NoAccess />;
  const sp = await searchParams;
  const list = await listDepartures(actor, { from: str(sp.from), days: Number(sp.days) || 14 });
  const days = Number(sp.days) || 14;
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Availability"
        description="Departures of every product. Open a product to change its schedules or one departure."
      />
      <section aria-labelledby="global" className="flex flex-col gap-3">
        <h2 id="global" className="text-lg font-semibold text-admin-900">
          Dates closed for all products
        </h2>
        <GlobalBlackouts
          rows={await listGlobalBlackouts(actor)}
          canEdit={hasPermission(actor.permissions, "availability:edit")}
        />
      </section>
      <section aria-labelledby="deps" className="flex flex-col gap-3">
        <h2 id="deps" className="text-lg font-semibold text-admin-900">
          Departures from {list.from} to {list.to}
        </h2>
        <PeriodForm action="/dashboard/availability" from={list.from} days={days} />
        <DeparturesTable rows={list.rows} linkTo="product" />
      </section>
    </div>
  );
}
