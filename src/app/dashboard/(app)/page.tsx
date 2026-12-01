import type { Metadata } from "next";
import { Alert } from "@/components/ui/Feedback";
import { StatusPill } from "@/components/ui/States";
import { describeUserAgent } from "@/lib/user-agent";
import { recentSignIns } from "@/server/modules/auth/staff-auth";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "./NoAccess";

export const metadata: Metadata = { title: "Overview" };

const when = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Cairo",
});

export default async function OverviewPage({ searchParams }: PageProps<"/dashboard">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "dashboard:view")) return <NoAccess />;
  const [params, signIns] = await Promise.all([searchParams, recentSignIns(actor.userId)]);
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-navy-900">Welcome, {actor.name}</h1>
        <p className="mt-1 text-grey-500">
          Bookings, tours and content modules are added in the next phases. Your access is shown below.
        </p>
      </div>
      {params.twoFactor === "enabled" && (
        <Alert tone="success">Two-factor authentication is on. You will need a code at every sign-in.</Alert>
      )}
      <section className="rounded-[6px] border border-grey-200 bg-white p-5">
        <h2 className="font-semibold text-navy-900">Your access</h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-[12rem_1fr]">
          <dt className="text-grey-500">Email</dt>
          <dd>{actor.email}</dd>
          <dt className="text-grey-500">Roles</dt>
          <dd className="flex flex-wrap gap-2">
            {actor.roleKeys.map((k) => (
              <StatusPill key={k}>{k.replaceAll("_", " ")}</StatusPill>
            ))}
          </dd>
          <dt className="text-grey-500">Two-factor authentication</dt>
          <dd>
            <StatusPill tone="success">On</StatusPill>
          </dd>
          <dt className="text-grey-500">Session</dt>
          <dd>Ends 12 hours after sign-in.</dd>
        </dl>
      </section>
      <section className="rounded-[6px] border border-grey-200 bg-white p-5">
        <h2 className="font-semibold text-navy-900">Your recent sign-ins</h2>
        <table className="mt-4 w-full text-start text-sm">
          <thead className="text-grey-500">
            <tr>
              <th className="py-2 text-start font-medium">Time (Cairo)</th>
              <th className="py-2 text-start font-medium">Result</th>
              <th className="py-2 text-start font-medium">Device</th>
              <th className="py-2 text-start font-medium">IP address</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grey-200">
            {signIns.map((e) => {
              const device = describeUserAgent(e.userAgent);
              return (
                <tr key={e.id}>
                  <td className="py-2 tabular-nums">{when.format(e.at)}</td>
                  <td className="py-2">
                    <StatusPill tone={e.success ? "success" : "danger"}>
                      {e.success
                        ? e.reason === "TWO_FACTOR_REQUIRED"
                          ? "Password OK, code requested"
                          : "Signed in"
                        : "Failed"}
                    </StatusPill>
                  </td>
                  <td className="py-2">{device ? `${device.browser} on ${device.os}` : "Unknown"}</td>
                  <td className="py-2 tabular-nums">{e.ipAddress ?? "Unknown"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
