import type { Metadata } from "next";
import { requireStaff } from "@/server/modules/auth/session";
import { productFormOptions } from "@/server/modules/catalog-admin/products";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { PageHeader, str } from "../../ui";
import { NewProductForm } from "./NewProductForm";

export const metadata: Metadata = { title: "Add a tour or excursion" };

export default async function NewProductPage({ searchParams }: PageProps<"/dashboard/products/new">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "product:create")) return <NoAccess />;
  const { destinations } = await productFormOptions();
  const type = str((await searchParams).type)?.toUpperCase() ?? "EXCURSION";
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Add a tour or excursion"
        description="This creates a draft that nobody else can see. Add texts, photos, prices and availability, then publish it."
      />
      {destinations.length === 0 ? (
        <p className="text-grey-500">Add a destination first, under Destinations.</p>
      ) : (
        <NewProductForm destinations={destinations} defaultType={type} />
      )}
    </div>
  );
}
