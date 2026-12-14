import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { localeInfo, type Locale } from "@/i18n/config";
import { requireStaff } from "@/server/modules/auth/session";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { loadSeoSettings, SEO_ENTITIES, seoEntityLabel, type SeoEntity } from "@/server/modules/seo/settings";
import { NoAccess } from "../../../../NoAccess";
import { inlineLink, PageHeader } from "../../../../ui";
import { SeoSettingsForm } from "./SeoSettingsForm";

export const metadata: Metadata = { title: "Search settings" };

const card = "rounded-2xl border border-admin-line bg-white p-5 shadow-card";

export default async function SeoSettingsPage({ params }: PageProps<"/dashboard/seo/settings/[type]/[id]">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "seo:view")) return <NoAccess />;
  const { type, id } = await params;
  if (!(SEO_ENTITIES as readonly string[]).includes(type)) notFound();
  const data = await loadSeoSettings(actor, type as SeoEntity, id);
  if (!data) notFound();
  const order = (l: string) => (l === "en" ? "" : l);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Search settings: ${data.name}`}
        description={
          <>
            {seoEntityLabel[type as SeoEntity]}. Set how this page appears in Google and when shared, one language at a
            time. Empty fields keep the texts from the editor. Back to the{" "}
            <Link href="/dashboard/seo" className={inlineLink}>
              SEO overview
            </Link>
            .
          </>
        }
      />
      {data.languages
        .sort((a, b) => order(a.locale).localeCompare(order(b.locale)))
        .map((l) => (
          <section key={l.locale} aria-labelledby={`seo-${l.locale}`} className={card}>
            <h2 id={`seo-${l.locale}`} className="mb-4 text-lg font-semibold text-admin-900">
              {localeInfo[l.locale as Locale]?.englishName ?? l.locale}
            </h2>
            <SeoSettingsForm
              entityType={type}
              entityId={id}
              locale={l.locale}
              values={l.override}
              fallback={{ title: l.seoTitle ?? l.name, description: l.seoDescription ?? "" }}
            />
          </section>
        ))}
    </div>
  );
}
