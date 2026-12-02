import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusPill } from "@/components/ui/States";
import { isLocale, localeInfo, locales } from "@/i18n/config";
import { requireStaff } from "@/server/modules/auth/session";
import { getDestinationForEdit } from "@/server/modules/catalog-admin/destinations";
import { listMedia } from "@/server/modules/media/library";
import { hasPermission, type Permission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { PRODUCT_STATUS_LABEL } from "../../products/labels";
import { inlineLink, str } from "../../ui";
import { DestinationSettings, DestinationStatus, DestinationTexts } from "./DestinationEditor";

export const metadata: Metadata = { title: "Edit destination" };

export default async function DestinationPage({
  params,
  searchParams,
}: PageProps<"/dashboard/destinations/[id]">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "destination:view")) return <NoAccess />;
  const d = await getDestinationForEdit(actor, (await params).id);
  if (!d) notFound();
  const sp = await searchParams;
  const tab = str(sp.tab) === "settings" ? "settings" : "texts";
  const langParam = str(sp.lang);
  const lang = isLocale(langParam) ? langParam : "en";
  const can = (p: Permission) => hasPermission(actor.permissions, p);
  const library =
    tab === "settings" && can("media:view")
      ? (await listMedia(actor, {})).rows.map((m) => ({
          id: m.id,
          thumbUrl: m.thumbUrl,
          filename: m.filename,
        }))
      : [];
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link href="/dashboard/destinations" className={inlineLink}>
          Destinations
        </Link>
      </nav>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          <h1 className="text-2xl font-semibold text-admin-900">{d.translations.en?.name ?? d.key}</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-grey-500">
            <StatusPill tone={d.status === "PUBLISHED" ? "success" : "neutral"}>
              {PRODUCT_STATUS_LABEL[d.status] ?? d.status}
            </StatusPill>
            <span>{d.key}</span>
          </p>
        </div>
        <DestinationStatus
          d={d}
          canPublish={can("destination:publish")}
          canArchive={can("destination:delete")}
        />
      </div>
      <nav aria-label="Destination sections" className="flex gap-1 border-b border-grey-200">
        {[
          ["texts", "Texts"],
          ["settings", "Photo and settings"],
        ].map(([k, label]) => (
          <Link
            key={k}
            href={`/dashboard/destinations/${d.id}${k === "settings" ? "?tab=settings" : ""}`}
            aria-current={tab === k ? "page" : undefined}
            className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm text-grey-500 aria-[current=page]:border-admin-900 aria-[current=page]:font-medium aria-[current=page]:text-admin-900"
          >
            {label}
          </Link>
        ))}
      </nav>
      {tab === "texts" ? (
        <>
          <nav aria-label="Language" className="flex flex-wrap gap-2">
            {locales.map((l) => (
              <Link
                key={l}
                href={`/dashboard/destinations/${d.id}${l === "en" ? "" : `?lang=${l}`}`}
                aria-current={lang === l ? "page" : undefined}
                className="rounded-full border border-grey-200 px-3 py-1 text-sm aria-[current=page]:border-admin-900 aria-[current=page]:bg-admin-900 aria-[current=page]:text-white"
              >
                {localeInfo[l].englishName}
                <span className="ms-1.5 opacity-70">
                  {d.translations[l]
                    ? d.translations[l].status === "PUBLISHED"
                      ? "· live"
                      : "· draft"
                    : "· empty"}
                </span>
              </Link>
            ))}
          </nav>
          <DestinationTexts
            d={d}
            locale={lang}
            languageName={localeInfo[lang].englishName}
            canEdit={can("destination:edit")}
            canPublish={can("destination:publish")}
          />
        </>
      ) : (
        <DestinationSettings d={d} library={library} canEdit={can("destination:edit") && can("media:view")} />
      )}
    </div>
  );
}
