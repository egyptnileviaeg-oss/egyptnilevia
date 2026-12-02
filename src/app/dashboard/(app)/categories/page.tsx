import type { Metadata } from "next";
import { requireStaff } from "@/server/modules/auth/session";
import { listCategoriesForStaff } from "@/server/modules/catalog-admin/destinations";
import { hasPermission, type Permission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../NoAccess";
import { PageHeader } from "../ui";
import { CategoryForm } from "./CategoryForm";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "product:view")) return <NoAccess />;
  const rows = await listCategoriesForStaff(actor);
  const can = (p: Permission) => hasPermission(actor.permissions, p);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Categories"
        description="Themes travellers can filter by, such as snorkelling or history. A name is shown only in the languages ticked as shown."
      />
      {rows.map((c) => (
        <CategoryForm
          key={`${c.id}-${JSON.stringify(c)}`}
          c={c}
          canEdit={can("product:edit")}
          canPublish={can("product:publish")}
          canDelete={can("product:delete")}
        />
      ))}
      {rows.length === 0 && <p className="text-grey-500">No categories yet.</p>}
      {can("product:edit") && (
        <section aria-labelledby="new-category" className="flex flex-col gap-2">
          <h2 id="new-category" className="text-lg font-semibold text-admin-900">
            Add a category
          </h2>
          <CategoryForm canEdit canPublish={can("product:publish")} canDelete={false} />
        </section>
      )}
    </div>
  );
}
