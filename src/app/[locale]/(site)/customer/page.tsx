import { redirect } from "next/navigation";
import { getLocale } from "@/i18n/dictionary";

/** The customer portal home arrives in Phase 5; until then the account area opens on settings. */
export default async function CustomerHome() {
  redirect(`/${await getLocale()}/customer/settings`);
}
