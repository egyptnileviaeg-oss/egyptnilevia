import type { Metadata } from "next";
import { StatusPill } from "@/components/ui/States";
import { describeUserAgent } from "@/lib/user-agent";
import { listLoginEvents } from "@/server/modules/audit/queries";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";

export const metadata: Metadata = { title: "Login history" };

const when = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "Africa/Cairo",
});

export default async function LoginHistoryPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "audit:view")) return <NoAccess />;
  const events = await listLoginEvents(actor);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-admin-900">Login history</h1>
        <p className="mt-1 text-grey-500">The latest 100 sign-in attempts for staff and customer accounts.</p>
      </div>
      <div className="relative overflow-x-auto rounded-xl border border-grey-200 bg-white shadow-card">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-grey-200 bg-grey-50 text-grey-500">
            <tr>
              <th className="px-4 py-3 text-start font-medium">Time (Cairo)</th>
              <th className="px-4 py-3 text-start font-medium">Account</th>
              <th className="px-4 py-3 text-start font-medium">Result</th>
              <th className="px-4 py-3 text-start font-medium">Device</th>
              <th className="px-4 py-3 text-start font-medium">IP address</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {events.map((e) => {
              const device = describeUserAgent(e.userAgent);
              return (
                <tr key={e.id}>
                  <td className="px-4 py-2.5 tabular-nums">{when.format(e.at)}</td>
                  <td className="px-4 py-2.5">
                    {e.email}
                    {e.user && (
                      <span className="ms-2 text-grey-500">
                        ({e.user.kind === "STAFF" ? "staff" : "customer"})
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusPill tone={e.success ? "success" : "danger"}>
                      {e.success
                        ? "Success"
                        : `Failed${e.reason ? ` · ${e.reason.toLowerCase().replaceAll("_", " ")}` : ""}`}
                    </StatusPill>
                  </td>
                  <td className="px-4 py-2.5">{device ? `${device.browser} on ${device.os}` : "Unknown"}</td>
                  <td className="px-4 py-2.5 tabular-nums">{e.ipAddress ?? "Unknown"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {events.length === 0 && <p className="p-4 text-grey-500">No sign-in attempts recorded yet.</p>}
      </div>
    </div>
  );
}
