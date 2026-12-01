import type { Metadata } from "next";
import { Suspense } from "react";
import { StaffResetForm } from "../StaffForms";

export const metadata: Metadata = { title: "Choose a new password" };

export default function StaffResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <StaffResetForm />
    </Suspense>
  );
}
