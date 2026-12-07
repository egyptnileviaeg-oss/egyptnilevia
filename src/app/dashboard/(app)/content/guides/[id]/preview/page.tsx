import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideView } from "@/components/public/GuideView";
import { isLocale } from "@/i18n/config";
import { loadMessages } from "@/i18n/dictionary";
import { requireStaff } from "@/server/modules/auth/session";
import { readGuide } from "@/server/modules/public/guides";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../../../NoAccess";
import { str } from "../../../../ui";

export const metadata: Metadata = { title: "Guide preview", robots: { index: false, follow: false } };

/** Staff-only preview of any language of a guide, drafts included, in the real public layout. */
export default async function GuidePreview({ params, searchParams }: PageProps<"/dashboard/content/guides/[id]/preview">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "content:view")) return <NoAccess />;
  const raw = str((await searchParams).lang);
  const locale = isLocale(raw) ? raw : "en";
  const g = await readGuide(locale, { id: (await params).id }, true);
  if (!g) notFound();
  return (
    <div lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="-m-4 bg-white font-sans text-charcoal-900 sm:-m-6">
      <GuideView g={g} locale={locale} t={await loadMessages(locale)} preview />
    </div>
  );
}
