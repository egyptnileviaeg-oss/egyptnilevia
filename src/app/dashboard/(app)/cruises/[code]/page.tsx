import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/modules/auth/session";
import { getCruiseForEdit } from "@/server/modules/catalog-admin/cruises";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { inlineLink, PageHeader } from "../../ui";
import { CruiseForm } from "./CruiseForm";

export const metadata: Metadata = { title: "Edit Nile cruise" };

export default async function CruiseEditPage({ params }: PageProps<"/dashboard/cruises/[code]">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "product:edit")) return <NoAccess />;
  const { code } = await params;
  const cruise = await getCruiseForEdit(actor, decodeURIComponent(code));
  if (!cruise) notFound();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={cruise.title}
        description={
          <>
            Cabin prices, ships and cruise facts for <span className="font-mono">{cruise.code}</span>.{" "}
            <Link href={`/dashboard/products/${cruise.id}`} className={inlineLink}>
              Edit texts, photos and itinerary
            </Link>{" "}
            ·{" "}
            <Link href="/dashboard/cruises" className={inlineLink}>
              All cruises
            </Link>
          </>
        }
      />
      <CruiseForm cruise={cruise} />
    </div>
  );
}
