import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusPill } from "@/components/ui/States";
import { isLocale, localeInfo, locales } from "@/i18n/config";
import { env } from "@/server/env";
import { requireStaff } from "@/server/modules/auth/session";
import { listDepartures } from "@/server/modules/catalog-admin/availability";
import {
  getProductForEdit,
  productFormOptions,
  publishProblems,
} from "@/server/modules/catalog-admin/products";
import { listMedia } from "@/server/modules/media/library";
import { hasPermission, type Permission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { inlineLink, str } from "../../ui";
import { BOOKING_MODE_LABEL, PRICING_LABEL, PRODUCT_STATUS_LABEL, PRODUCT_TYPE_LABEL } from "../labels";
import { AvailabilitySection } from "./AvailabilitySection";
import { ExtrasSection, ItinerarySection, PickupsSection, PricesSection } from "./ListSections";
import { PhotosSection } from "./PhotosSection";
import { PublishPanel } from "./PublishPanel";
import { SettingsSection } from "./SettingsSection";
import { TextsSection } from "./TextsSection";

export const metadata: Metadata = { title: "Edit product" };

const TABS = [
  ["texts", "Texts"],
  ["settings", "Settings"],
  ["photos", "Photos"],
  ["prices", "Prices"],
  ["itinerary", "Itinerary"],
  ["extras", "Extras"],
  ["pickups", "Pickups"],
  ["availability", "Availability"],
] as const;
type Tab = (typeof TABS)[number][0];
const LANGUAGE_TABS: Tab[] = ["texts", "itinerary", "extras"];

export default async function EditProductPage({
  params,
  searchParams,
}: PageProps<"/dashboard/products/[id]">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "product:view")) return <NoAccess />;
  const p = await getProductForEdit(actor, (await params).id);
  if (!p) notFound();
  const sp = await searchParams;
  const tabParam = str(sp.tab);
  const tab: Tab = TABS.some(([k]) => k === tabParam) ? (tabParam as Tab) : "texts";
  const langParam = str(sp.lang);
  const lang = isLocale(langParam) ? langParam : "en";
  const can = (x: Permission) => hasPermission(actor.permissions, x);
  const canEdit = can("product:edit");
  const href = (t: Tab, l = lang) =>
    `/dashboard/products/${p.id}?tab=${t}${LANGUAGE_TABS.includes(t) && l !== "en" ? `&lang=${l}` : ""}`;
  const title = p.translations.en?.title ?? Object.values(p.translations)[0]?.title ?? p.code;
  const problems = publishProblems(p);

  let body: React.ReactNode;
  if (tab === "texts")
    body = (
      <TextsSection
        p={p}
        locale={lang}
        languageName={localeInfo[lang].englishName}
        canEdit={canEdit}
        canPublish={can("product:publish")}
      />
    );
  else if (tab === "settings")
    body = <SettingsSection p={p} options={await productFormOptions()} canEdit={canEdit} />;
  else if (tab === "photos") {
    const library = can("media:view") ? (await listMedia(actor, {})).rows : [];
    body = (
      <PhotosSection
        p={p}
        library={library.map((m) => ({
          id: m.id,
          thumbUrl: m.thumbUrl,
          filename: m.filename,
          alt: m.alt.en,
        }))}
        canEdit={canEdit && can("media:view")}
        canUpload={can("media:create")}
        maxMb={env().MEDIA_MAX_UPLOAD_MB}
      />
    );
  } else if (tab === "prices") body = <PricesSection p={p} canEdit={canEdit} />;
  else if (tab === "itinerary")
    body = (
      <ItinerarySection p={p} canEdit={canEdit} locale={lang} languageName={localeInfo[lang].englishName} />
    );
  else if (tab === "extras")
    body = (
      <ExtrasSection p={p} canEdit={canEdit} locale={lang} languageName={localeInfo[lang].englishName} />
    );
  else if (tab === "pickups")
    body = (
      <PickupsSection p={p} canEdit={canEdit} destinations={(await productFormOptions()).destinations} />
    );
  else
    body = can("availability:view") ? (
      <AvailabilitySection
        p={p}
        departures={(await listDepartures(actor, { productId: p.id, days: 60 })).rows}
        canEdit={can("availability:edit")}
      />
    ) : (
      <NoAccess />
    );

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link href="/dashboard/products" className={inlineLink}>
          Tours and excursions
        </Link>
      </nav>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          <h1 className="text-2xl font-semibold text-admin-900">{title}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-grey-500">
            <StatusPill
              tone={p.status === "PUBLISHED" ? "success" : p.status === "UNPUBLISHED" ? "warning" : "neutral"}
            >
              {PRODUCT_STATUS_LABEL[p.status]}
            </StatusPill>
            <span>
              {p.code} · {PRODUCT_TYPE_LABEL[p.type]} · {BOOKING_MODE_LABEL[p.bookingMode]} ·{" "}
              {PRICING_LABEL[p.pricingModel]}
            </span>
          </p>
          {sp.copied && (
            <p role="status" className="mt-3 rounded-md bg-success-50 px-3 py-2 text-sm text-success-600">
              This is a draft copy. Review the texts and set availability before publishing.
            </p>
          )}
        </div>
        <PublishPanel
          productId={p.id}
          status={p.status}
          problems={problems}
          canPublish={can("product:publish")}
          canArchive={can("product:delete")}
        />
      </div>
      <nav aria-label="Product sections" className="flex flex-wrap gap-1 border-b border-grey-200">
        {TABS.map(([k, label]) => (
          <Link
            key={k}
            href={href(k)}
            aria-current={tab === k ? "page" : undefined}
            className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm text-grey-500 aria-[current=page]:border-admin-900 aria-[current=page]:font-medium aria-[current=page]:text-admin-900"
          >
            {label}
          </Link>
        ))}
      </nav>
      {LANGUAGE_TABS.includes(tab) && (
        <nav aria-label="Language" className="flex flex-wrap gap-2">
          {locales.map((l) => {
            const t = p.translations[l];
            return (
              <Link
                key={l}
                href={href(tab, l)}
                aria-current={lang === l ? "page" : undefined}
                className="rounded-full border border-grey-200 px-3 py-1 text-sm aria-[current=page]:border-admin-900 aria-[current=page]:bg-admin-900 aria-[current=page]:text-white"
              >
                {localeInfo[l].englishName}
                <span className="ms-1.5 opacity-70">
                  {t ? (t.status === "PUBLISHED" ? "· live" : "· draft") : "· empty"}
                </span>
              </Link>
            );
          })}
        </nav>
      )}
      <div>{body}</div>
    </div>
  );
}
