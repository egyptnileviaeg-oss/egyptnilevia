import type { Metadata } from "next";
import Link from "next/link";
import { StatusPill, type StatusTone } from "@/components/ui/States";
import { listCoupons } from "@/server/modules/admin/marketing";
import { requireStaff } from "@/server/modules/auth/session";
import { cairoDate } from "@/server/modules/booking/time";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { RowMenu } from "../../RowMenu";
import { inlineLink, PageHeader, primaryLink, str, tableWrap, td, th } from "../../ui";
import { couponRowAction } from "../actions";
import { CouponForm, type CouponDefaults } from "./CouponForm";

export const metadata: Metadata = { title: "Coupons" };

const STATE: Record<string, [string, StatusTone]> = {
  live: ["Live", "success"],
  scheduled: ["Scheduled", "info"],
  ended: ["Ended", "neutral"],
  usedUp: ["Used up", "warning"],
  off: ["Off", "neutral"],
};

const EMPTY: CouponDefaults = {
  id: null,
  code: "",
  type: "PERCENTAGE",
  value: "",
  startsOn: "",
  endsOn: "",
  maxUses: "",
  maxUsesPerCustomer: "",
  minBookingAmount: "",
  active: true,
};

export default async function CouponsPage({ searchParams }: PageProps<"/dashboard/marketing/coupons">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "marketing:view")) return <NoAccess />;
  const sp = await searchParams;
  const rows = await listCoupons(actor);
  const canEdit = hasPermission(actor.permissions, "marketing:edit");
  const editId = str(sp.edit);
  const editing = editId ? rows.find((c) => c.id === editId) : undefined;
  const showForm = canEdit && (str(sp.new) === "1" || !!editing);
  const base = "/dashboard/marketing/coupons";
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Coupons"
        description="Discount codes travellers enter when booking. The booking engine checks dates, limits and minimum amounts; a used coupon is kept for the records and can only be switched off."
        actions={
          canEdit && !showForm ? (
            <Link href={`${base}?new=1`} className={primaryLink}>
              New coupon
            </Link>
          ) : null
        }
      />
      {sp.saved && (
        <p role="status" className="rounded-md bg-success-50 px-3 py-2 text-sm text-success-600">
          Coupon saved.
        </p>
      )}
      {showForm && (
        <>
          <CouponForm
            key={editing?.id ?? "new"}
            d={
              editing
                ? {
                    id: editing.id,
                    code: editing.code,
                    type: editing.type,
                    value: editing.value,
                    startsOn: editing.startsAt ? cairoDate(editing.startsAt) : "",
                    endsOn: editing.endsAt ? cairoDate(editing.endsAt) : "",
                    maxUses: editing.maxUses?.toString() ?? "",
                    maxUsesPerCustomer: editing.maxUsesPerCustomer?.toString() ?? "",
                    minBookingAmount: editing.minBookingAmount ?? "",
                    active: editing.active,
                  }
                : EMPTY
            }
          />
          <Link href={base} className={`${inlineLink} text-sm`}>
            Cancel
          </Link>
        </>
      )}
      <div className={tableWrap}>
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr>
              <th className={th}>Code</th>
              <th className={th}>Discount</th>
              <th className={th}>Dates (Cairo)</th>
              <th className={`${th} text-end`}>Used</th>
              <th className={th}>Minimum</th>
              <th className={th}>Status</th>
              <th className={th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const [label, tone] = STATE[c.state]!;
              return (
                <tr key={c.id}>
                  <td className={`${td} font-mono font-medium`}>{c.code}</td>
                  <td className={`${td} tabular-nums`}>
                    {c.type === "PERCENTAGE" ? `${Number(c.value)}%` : `US$${c.value}`}
                  </td>
                  <td className={`${td} tabular-nums`}>
                    {c.startsAt ? cairoDate(c.startsAt) : "Any time"} –{" "}
                    {c.endsAt ? cairoDate(c.endsAt) : "no end"}
                  </td>
                  <td className={`${td} text-end tabular-nums`}>
                    {c.usedCount}
                    {c.maxUses != null ? ` / ${c.maxUses}` : ""}
                  </td>
                  <td className={`${td} tabular-nums`}>
                    {c.minBookingAmount ? `US$${c.minBookingAmount}` : "—"}
                  </td>
                  <td className={td}>
                    <StatusPill tone={tone}>{label}</StatusPill>
                  </td>
                  <td className={`${td} text-end`}>
                    <RowMenu
                      label={`Actions for ${c.code}`}
                      action={couponRowAction.bind(null, c.id)}
                      items={
                        canEdit
                          ? [
                              { id: "edit", label: "Edit", href: `${base}?edit=${c.id}` },
                              c.active
                                ? { id: "off", label: "Switch off" }
                                : { id: "on", label: "Switch on" },
                              {
                                id: "delete",
                                label: "Delete",
                                danger: true,
                                confirm: {
                                  title: `Delete ${c.code}?`,
                                  message:
                                    "Only unused coupons can be deleted. Used coupons stay for the booking records.",
                                  label: "Delete",
                                },
                              },
                            ]
                          : []
                      }
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-4 text-grey-500">No coupons yet.</p>}
      </div>
    </div>
  );
}
