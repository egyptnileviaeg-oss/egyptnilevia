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
import { str } from "../../ui";
import { BOOKING_MODE_LABEL, PRODUCT_STATUS_LABEL, PRODUCT_TYPE_LABEL } from "../labels";
import { AvailabilitySection } from "./AvailabilitySection";
import { ExtrasSection, ItinerarySection, PickupsSection, PricesSection } from "./ListSections";
import { PhotosSection } from "./PhotosSection";
import { TranslatePanel } from "../../TranslatePanel";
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

  const chip = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap";
  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-grey-500">
        <Link href="/dashboard/products" className="hover:text-admin-teal-ink hover:underline">
          Tours and excursions
        </Link>
        <span aria-hidden>/</span>
        <span className="truncate text-admin-900">{p.code}</span>
      </nav>
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-3 rounded-2xl border border-admin-line bg-white p-5 shadow-card">
          <div className="flex items-start gap-4">
            {p.cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={p.cover.url}
                alt=""
                className="hidden size-20 shrink-0 rounded-xl object-cover sm:block"
              />
            ) : null}
            <div className="min-w-0">
              <h1 className="text-2xl leading-tight font-semibold text-admin-900">{title}</h1>
              <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <StatusPill
                  tone={
                    p.status === "PUBLISHED" ? "success" : p.status === "UNPUBLISHED" ? "warning" : "neutral"
                  }
                >
                  {PRODUCT_STATUS_LABEL[p.status]}
                </StatusPill>
                <span className={`${chip} bg-admin-soft font-mono text-admin-800`}>{p.code}</span>
                <span
                  className={`${chip} ${p.type === "TOUR" ? "bg-admin-sky text-admin-800" : "bg-admin-mint text-admin-teal-ink"}`}
                >
                  {PRODUCT_TYPE_LABEL[p.type]}
                </span>
                <span className={`${chip} border border-admin-line text-grey-700`}>
                  {BOOKING_MODE_LABEL[p.bookingMode]}
                </span>
                <span className={`${chip} bg-admin-lavender text-admin-gold-ink`}>
                  Prices per person, USD
                </span>
              </p>
            </div>
          </div>
          {sp.copied && (
            <p role="status" className="rounded-lg bg-success-50 px-3 py-2 text-sm text-success-600">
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
      <nav
        aria-label="Product sections"
        className="flex gap-1 overflow-x-auto rounded-2xl border border-admin-line bg-white p-1.5 shadow-card"
      >
        {TABS.map(([k, label]) => (
          <Link
            key={k}
            href={href(k)}
            aria-current={tab === k ? "page" : undefined}
            className="shrink-0 rounded-xl px-3.5 py-2 text-sm font-medium whitespace-nowrap text-grey-700 hover:bg-admin-soft hover:text-admin-900 aria-[current=page]:bg-admin-900 aria-[current=page]:text-white aria-[current=page]:shadow-card"
          >
            {label}
          </Link>
        ))}
      </nav>
      {LANGUAGE_TABS.includes(tab) && <TranslatePanel kind="product" id={p.id} canEdit={canEdit} />}
      {LANGUAGE_TABS.includes(tab) && (
        <nav aria-label="Language" className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-grey-500">Language:</span>
          {locales.map((l) => {
            const t = p.translations[l];
            const state = t ? (t.status === "PUBLISHED" ? "live" : "draft") : "empty";
            return (
              <Link
                key={l}
                href={href(tab, l)}
                aria-current={lang === l ? "page" : undefined}
                className="inline-flex items-center gap-1.5 rounded-full border border-admin-line bg-white px-3 py-1 text-sm text-grey-700 hover:border-admin-teal/50 aria-[current=page]:border-admin-teal aria-[current=page]:bg-admin-mint aria-[current=page]:font-semibold aria-[current=page]:text-admin-teal-ink"
              >
                <span
                  aria-hidden
                  className={`size-2 rounded-full ${state === "live" ? "bg-success-600" : state === "draft" ? "bg-admin-gold" : "bg-grey-300"}`}
                />
                {localeInfo[l].englishName}
                <span className="text-xs">
                  {state === "live" ? "Published" : state === "draft" ? "Draft" : "Empty"}
                </span>
              </Link>
            );
          })}
        </nav>
      )}
      <div className="rounded-2xl border border-admin-line bg-white p-4 shadow-card sm:p-6">{body}</div>
    </div>
  );
}
