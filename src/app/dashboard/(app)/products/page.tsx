import type { Metadata } from "next";
import Link from "next/link";
import { StatusPill } from "@/components/ui/States";
import { requireStaff } from "@/server/modules/auth/session";
import { listProductsForStaff } from "@/server/modules/catalog-admin/products";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { when } from "../enquiries/labels";
import { NoAccess } from "../NoAccess";
import {
  FilterTabs,
  inlineLink,
  PageHeader,
  Pager,
  primaryLink,
  SearchForm,
  str,
  tableWrap,
  td,
  th,
} from "../ui";
import { ProductRowMenu } from "./ProductRowMenu";
import { PRODUCT_STATUS_LABEL, PRODUCT_TYPE_LABEL, BOOKING_MODE_LABEL } from "./labels";

export const metadata: Metadata = { title: "Tours and excursions" };

const TONE = { DRAFT: "neutral", PUBLISHED: "success", UNPUBLISHED: "warning", ARCHIVED: "danger" } as const;

export default async function ProductsPage({ searchParams }: PageProps<"/dashboard/products">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "product:view")) return <NoAccess />;
  const sp = await searchParams;
  const typeParam = str(sp.type)?.toUpperCase();
  const type = typeParam === "TOUR" || typeParam === "EXCURSION" ? typeParam : undefined;
  const status = str(sp.status);
  const q = str(sp.q);
  const featured = str(sp.featured) === "1";
  const list = await listProductsForStaff(actor, { type, status, q, featured, page: Number(sp.page) || 1 });
  const can = {
    edit: hasPermission(actor.permissions, "product:edit"),
    create: hasPermission(actor.permissions, "product:create"),
    publish: hasPermission(actor.permissions, "product:publish"),
    remove: hasPermission(actor.permissions, "product:delete"),
  };
  const typeKey = type?.toLowerCase();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={type === "EXCURSION" ? "Excursions" : type === "TOUR" ? "Tours" : "Tours and excursions"}
        description="Everything travellers can book. A product appears on the website only when it is published and its language is published."
        actions={
          hasPermission(actor.permissions, "product:create") ? (
            <Link href="/dashboard/products/new" className={primaryLink}>
              Add a tour or excursion
            </Link>
          ) : null
        }
      />
      {sp.archived && (
        <p role="status" className="text-sm text-success-600">
          The product was archived.
        </p>
      )}
      <div className="flex flex-col gap-3">
        <FilterTabs
          label="Filter by type"
          base="/dashboard/products"
          param="type"
          current={typeKey}
          keep={{ status, q, featured: featured ? "1" : undefined }}
          options={[
            { value: undefined, label: "All types" },
            { value: "tour", label: "Tours" },
            { value: "excursion", label: "Excursions" },
          ]}
        />
        <FilterTabs
          label="Filter by status"
          base="/dashboard/products"
          param="status"
          current={status}
          keep={{ type: typeKey, q, featured: featured ? "1" : undefined }}
          options={[
            { value: undefined, label: "Any status" },
            ...["DRAFT", "PUBLISHED", "UNPUBLISHED"].map((s) => ({
              value: s,
              label: PRODUCT_STATUS_LABEL[s],
            })),
          ]}
        />
        <FilterTabs
          label="Featured"
          base="/dashboard/products"
          param="featured"
          current={featured ? "1" : undefined}
          keep={{ type: typeKey, status, q }}
          options={[
            { value: undefined, label: "All products" },
            { value: "1", label: "Featured, in website order" },
          ]}
        />
        <SearchForm
          action="/dashboard/products"
          value={q}
          label="Search by title or code"
          hidden={{ type: typeKey, status, featured: featured ? "1" : undefined }}
        />
      </div>
      <div className={tableWrap}>
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
            <tr>
              <th className={th}>Product</th>
              <th className={th}>Type</th>
              <th className={th}>Booking</th>
              <th className={th}>Adult price</th>
              <th className={th}>Open departures</th>
              <th className={th}>Live languages</th>
              <th className={th}>Status</th>
              <th className={th}>Updated (Cairo)</th>
              <th className={th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {list.rows.map((p) => (
              <tr key={p.id}>
                <td className={td}>
                  <Link href={`/dashboard/products/${p.id}`} className={inlineLink}>
                    {p.title}
                  </Link>
                  <span className="block text-grey-500">
                    {p.code} · {p.destination}
                    {p.isFeatured && <span className="ms-2 font-medium text-blue-600">Featured</span>}
                  </span>
                </td>
                <td className={td}>{PRODUCT_TYPE_LABEL[p.type]}</td>
                <td className={td}>{BOOKING_MODE_LABEL[p.bookingMode]}</td>
                <td className={`${td} tabular-nums`}>{p.adultPrice ? `US$${p.adultPrice}` : "—"}</td>
                <td className={`${td} tabular-nums`}>{p.openDepartures}</td>
                <td className={`${td} uppercase`}>{p.languages.join(", ") || "—"}</td>
                <td className={td}>
                  <StatusPill tone={TONE[p.status as keyof typeof TONE] ?? "neutral"}>
                    {PRODUCT_STATUS_LABEL[p.status]}
                  </StatusPill>
                </td>
                <td className={`${td} tabular-nums`}>{when.format(p.updatedAt)}</td>
                <td className={`${td} text-end`}>
                  <ProductRowMenu
                    product={{
                      id: p.id,
                      title: p.title,
                      status: p.status,
                      isFeatured: p.isFeatured,
                      liveHref: p.liveSlug
                        ? `/en/${p.type === "TOUR" ? "tours" : "excursions"}/${p.liveSlug}`
                        : null,
                    }}
                    can={can}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.rows.length === 0 && (
          <p className="p-4 text-grey-500">
            {q || status || type || featured
              ? "Nothing matches these filters."
              : "No tours or excursions yet. Add the first one to start selling."}
          </p>
        )}
      </div>
      <Pager
        base="/dashboard/products"
        page={list.page}
        pages={list.pages}
        params={{ type: typeKey, status, q, featured: featured ? "1" : undefined }}
      />
    </div>
  );
}
