import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, ShieldOff } from "lucide-react";
import { requireStaff } from "@/server/modules/auth/session";
import { PageHeader, primaryLink } from "../ui";
import { PasswordForm } from "./PasswordForm";
import { TwoFactorOff } from "./TwoFactorOff";

export const metadata: Metadata = { title: "My account" };

const card = "rounded-2xl border border-admin-line bg-white p-5 shadow-card sm:p-6";

/** The signed-in staff member's own details, sign-in security and password. */
export default async function AccountPage() {
  const { actor } = await requireStaff();
  const role = actor.isSuperAdmin
    ? "Super admin"
    : actor.roleKeys.map((r) => r.replace(/[-_]/g, " ")).join(", ") || "Staff";
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="My account" description="Your details and how you sign in to the dashboard." />
      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="acc-details" className={card}>
          <h2 id="acc-details" className="text-lg font-semibold text-admin-900">
            Details
          </h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <div>
              <dt className="text-admin-muted">Name</dt>
              <dd className="font-medium text-admin-900">{actor.name}</dd>
            </div>
            <div>
              <dt className="text-admin-muted">Email</dt>
              <dd className="font-medium text-admin-900">{actor.email}</dd>
            </div>
            <div>
              <dt className="text-admin-muted">Role</dt>
              <dd className="font-medium text-admin-900 capitalize">{role}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-admin-muted">
            To change your name, email or role, ask a super admin (Staff).
          </p>
        </section>
        <section aria-labelledby="acc-2fa" className={card}>
          <h2 id="acc-2fa" className="text-lg font-semibold text-admin-900">
            Two-step sign-in
          </h2>
          {actor.twoFactorEnabled ? (
            <>
              <p className="mt-4 flex items-center gap-2 text-sm text-admin-900">
                <ShieldCheck aria-hidden className="size-5 text-success-600" />
                On. Every sign-in asks for a code from your authenticator app.
              </p>
              <TwoFactorOff />
            </>
          ) : (
            <>
              <p className="mt-4 flex items-center gap-2 text-sm text-admin-900">
                <ShieldOff aria-hidden className="size-5 text-danger-600" />
                Off. Sign-in asks only for your password.
              </p>
              <Link href="/dashboard/setup-2fa" className={`${primaryLink} mt-4`}>
                Turn on two-step sign-in
              </Link>
            </>
          )}
        </section>
      </div>
      <section aria-labelledby="acc-password" className={card}>
        <h2 id="acc-password" className="mb-4 text-lg font-semibold text-admin-900">
          Change password
        </h2>
        <PasswordForm />
      </section>
    </div>
  );
}
