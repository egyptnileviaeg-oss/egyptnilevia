import type { Metadata } from "next";
import { StaffForgotForm } from "../StaffForms";

export const metadata: Metadata = { title: "Reset password" };

export default function StaffForgotPasswordPage() {
  return <StaffForgotForm />;
}
