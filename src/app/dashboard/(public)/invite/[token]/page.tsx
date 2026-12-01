import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Alert } from "@/components/ui/Feedback";
import { Skeleton } from "@/components/ui/States";
import { findOpenInvitation } from "@/server/modules/staff/staff-service";
import { AcceptInvitationForm } from "../../StaffForms";

export const metadata: Metadata = { title: "Accept invitation", referrer: "no-referrer" };

export default function InvitationPage({ params }: PageProps<"/dashboard/invite/[token]">) {
  return (
    <Suspense fallback={<Skeleton className="h-72 w-full" />}>
      <Invitation params={params} />
    </Suspense>
  );
}

async function Invitation({ params }: { params: PageProps<"/dashboard/invite/[token]">["params"] }) {
  await connection(); // always read the invitation at request time, never from a prerender
  const { token } = await params;
  const invitation = await findOpenInvitation(token);
  if (!invitation) {
    return (
      <div className="flex flex-col gap-5">
        <h1 className="text-xl font-semibold text-navy-900">Invitation not valid</h1>
        <Alert tone="error">
          This invitation link is invalid, has expired or has already been used. Ask an administrator for a
          new one.
        </Alert>
        <Link href="/dashboard/sign-in" className="text-sm font-medium text-blue-600 underline">
          Go to staff sign-in
        </Link>
      </div>
    );
  }
  return <AcceptInvitationForm token={token} email={invitation.email} name={invitation.name} />;
}
