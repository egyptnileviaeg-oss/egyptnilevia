import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/States";
import { requireStaff } from "@/server/modules/auth/session";
import { TwoFactorSetup } from "../StaffForms";

export const metadata: Metadata = { title: "Set up two-factor authentication" };

export default function SetupTwoFactorPage() {
  return (
    <Suspense fallback={<Skeleton className="h-72 w-full" />}>
      <Setup />
    </Suspense>
  );
}

async function Setup() {
  const { actor } = await requireStaff({ allowWithoutTwoFactor: true });
  if (actor.twoFactorEnabled) redirect("/dashboard");
  return <TwoFactorSetup />;
}
