"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isLocale } from "@/i18n/config";
import { revokeMyOtherSessions, revokeMySession, signOut } from "@/server/modules/auth/customer-auth";

function localeOf(form: FormData) {
  const v = String(form.get("locale") ?? "");
  return isLocale(v) ? v : "en";
}

export async function revokeSessionAction(form: FormData) {
  const locale = localeOf(form);
  const h = await headers();
  if (form.get("current") === "1") {
    await signOut(h);
    redirect(`/${locale}`);
  }
  await revokeMySession(h, String(form.get("sessionId") ?? ""));
  revalidatePath(`/${locale}/customer/settings`);
}

export async function revokeOthersAction(form: FormData) {
  await revokeMyOtherSessions(await headers());
  revalidatePath(`/${localeOf(form)}/customer/settings`);
}
