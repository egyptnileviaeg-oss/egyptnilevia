import { redirect } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { getSession } from "@/server/modules/auth/session";

/**
 * A signed-in customer who opens the sign-in or register page (for example from the header's account
 * icon) is sent to their account instead. Rendered inside a Suspense boundary: it reads the session.
 */
export async function RedirectIfSignedIn({ locale }: { locale: Locale }) {
  const s = await getSession();
  if (s?.user.kind === "CUSTOMER") redirect(`/${locale}/customer/settings`);
  return null;
}
