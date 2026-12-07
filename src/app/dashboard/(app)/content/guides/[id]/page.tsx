import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireStaff } from "@/server/modules/auth/session";
import { GUIDE_SECTION_TYPES, getGuideForEdit, guideOptions } from "@/server/modules/cms/guides";
import { listPickerMedia } from "@/server/modules/media/library";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../../NoAccess";
import { inlineLink, PageHeader, secondaryLink, str } from "../../../ui";
import { LanguageTabs } from "../../LanguageTabs";
import { GuideEditor } from "./GuideEditor";

export const metadata: Metadata = { title: "Edit travel guide" };

export default async function EditGuidePage({ params, searchParams }: PageProps<"/dashboard/content/guides/[id]">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "content:view")) return <NoAccess />;
  const g = await getGuideForEdit(actor, (await params).id);
  if (!g) notFound();
  const raw = str((await searchParams).lang);
  const lang = isLocale(raw) ? raw : "en";
  const [options, images] = await Promise.all([guideOptions(actor), listPickerMedia(actor, "IMAGE")]);
  const city = g.destination.names.en ?? g.destination.key;
  const live = g.status === "PUBLISHED" && g.texts[lang]?.status === "PUBLISHED";
  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link href="/dashboard/content/guides" className={inlineLink}>
          Travel Guides
        </Link>
      </nav>
      <PageHeader
        title={`${city} Travel Guide`}
        description={`Destination: ${city} · Guide status: ${g.status.toLowerCase()} · Last saved ${g.updatedAt.slice(0, 16).replace("T", " ")} UTC`}
        actions={
          <>
            <Link href={`/dashboard/content/guides/${g.id}/preview?lang=${lang}`} target="_blank" className={secondaryLink}>
              Preview
            </Link>
            {live && (
              <Link href={`/${lang}/travel-guide/${g.texts[lang]!.slug}`} target="_blank" className={secondaryLink}>
                Open on the website
              </Link>
            )}
          </>
        }
      />
      <LanguageTabs
        base={`/dashboard/content/guides/${g.id}`}
        current={lang}
        status={Object.fromEntries(Object.entries(g.texts).map(([l, t]) => [l, t!.status]))}
      />
      <GuideEditor
        key={lang}
        g={g}
        lang={lang}
        sectionTypes={GUIDE_SECTION_TYPES}
        products={options.products.map((p) => ({ id: p.id, label: p.published ? p.label : `${p.label} · not published` }))}
        destinations={options.destinations.map((d) => ({ id: d.id, label: d.name }))}
        images={images}
        canEdit={hasPermission(actor.permissions, "content:edit")}
        canPublish={hasPermission(actor.permissions, "content:publish")}
        canUpload={hasPermission(actor.permissions, "media:create")}
      />
    </div>
  );
}
