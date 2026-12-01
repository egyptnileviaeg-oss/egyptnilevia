import type { Metadata } from "next";
import { Suspense } from "react";
import { StaffSignInForm } from "../StaffForms";

export const metadata: Metadata = { title: "Sign in" };

export default function StaffSignInPage() {
  return (
    <Suspense fallback={null}>
      <StaffSignInForm />
    </Suspense>
  );
}
