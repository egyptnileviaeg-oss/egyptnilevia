"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { requestPasswordReset, resetPassword } from "@/server/modules/auth/customer-auth";
import {
  beginTwoFactorSetup,
  clearTwoFactorOptOut,
  confirmTwoFactorSetup,
  staffSignIn,
  staffVerifySecondFactor,
} from "@/server/modules/auth/staff-auth";
import { requireStaff } from "@/server/modules/auth/session";
import { consumeAll, RATE_LIMITS } from "@/server/modules/security/rate-limit";
import { clientIp } from "@/server/modules/security/request";
import { verifyTurnstile } from "@/server/modules/security/turnstile";
import { acceptInvitation, StaffError } from "@/server/modules/staff/staff-service";

export type StaffFormState =
  | { status: "idle" }
  | { status: "error"; message: string; email?: string }
  | { status: "success"; message: string }
  | { status: "two-factor"; message?: string }
  | { status: "enrol"; qrDataUrl: string; secret: string; backupCodes: string[] };

export async function staffSignInAction(_: StaffFormState, form: FormData): Promise<StaffFormState> {
  const email = String(form.get("email") ?? "");
  const h = await headers();
  if (!(await verifyTurnstile(form, clientIp(h))))
    return { status: "error", message: "Please complete the security check and try again.", email };
  const result = await staffSignIn({ email, password: form.get("password") }, h);
  if (!result.ok) return { status: "error", message: result.message, email };
  if (result.twoFactor) return { status: "two-factor" };
  redirect("/dashboard"); // no 2FA yet: the dashboard sends them to setup
}

export async function staffSecondFactorAction(_: StaffFormState, form: FormData): Promise<StaffFormState> {
  const result = await staffVerifySecondFactor(
    { code: form.get("code"), method: form.get("method") === "backup" ? "backup" : "totp" },
    await headers(),
  );
  if (!result.ok) return { status: "two-factor", message: result.message };
  redirect("/dashboard");
}

export async function staffForgotPasswordAction(_: StaffFormState, form: FormData): Promise<StaffFormState> {
  const email = String(form.get("email") ?? "");
  const result = await requestPasswordReset({ email }, "/dashboard/reset-password", await headers());
  if (!result.ok) {
    return {
      status: "error",
      message:
        result.error === "tooManyAttempts"
          ? "Too many attempts. Try again later."
          : "Enter a valid email address.",
    };
  }
  return {
    status: "success",
    message: `If a staff account exists for ${result.email}, a reset link is on its way. It is valid for 1 hour.`,
  };
}

export async function staffResetPasswordAction(_: StaffFormState, form: FormData): Promise<StaffFormState> {
  const result = await resetPassword({ token: form.get("token"), password: form.get("password") });
  if (!result.ok) {
    return {
      status: "error",
      message:
        result.error === "passwordTooShort"
          ? "Use at least 10 characters."
          : result.error === "weakPassword"
            ? "This password appears in known data breaches. Choose another one."
            : "This reset link is invalid or has expired.",
    };
  }
  return { status: "success", message: "Your password has been changed. Sign in with it to continue." };
}

export async function acceptInvitationAction(_: StaffFormState, form: FormData): Promise<StaffFormState> {
  const h = await headers();
  if (!(await consumeAll([`invite:ip:${clientIp(h)}`], RATE_LIMITS.invitationAccept))) {
    return { status: "error", message: "Too many attempts. Try again later." };
  }
  try {
    await acceptInvitation({
      token: form.get("token"),
      name: form.get("name"),
      password: form.get("password"),
    });
  } catch (error) {
    if (error instanceof StaffError) return { status: "error", message: error.message };
    if (error instanceof ZodError)
      return { status: "error", message: error.issues[0]?.message ?? "Check the form." };
    throw error;
  }
  redirect("/dashboard/sign-in?welcome=1");
}

export async function beginTwoFactorAction(_: StaffFormState, form: FormData): Promise<StaffFormState> {
  await requireStaff({ allowWithoutTwoFactor: true });
  const result = await beginTwoFactorSetup({ password: form.get("password") }, await headers());
  if (!result.ok) return { status: "error", message: result.message };
  return {
    status: "enrol",
    qrDataUrl: result.qrDataUrl,
    secret: result.secret,
    backupCodes: result.backupCodes,
  };
}

export async function confirmTwoFactorAction(_: StaffFormState, form: FormData): Promise<StaffFormState> {
  const { actor } = await requireStaff({ allowWithoutTwoFactor: true });
  const result = await confirmTwoFactorSetup({ code: form.get("code") }, await headers());
  if (!result.ok) return { status: "error", message: result.message };
  await clearTwoFactorOptOut(actor.userId);
  redirect("/dashboard?twoFactor=enabled");
}
