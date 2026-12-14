import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, localeInfo } from "@/i18n/config";
import { requireStaff } from "@/server/modules/auth/session";
import { getPageForEdit } from "@/server/modules/cms/documents";
import { listPickerMedia } from "@/server/modules/media/library";
import { hasPermission, type Permission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../../NoAccess";
import { inlineLink, str } from "../../../ui";
import { DocTextForm, PageSettingsForm } from "../../DocEditor";
import { LanguageTabs } from "../../LanguageTabs";
import { TranslatePanel } from "../../../TranslatePanel";

export const metadata: Metadata = { title: "Edit page" };

export default async function EditPage({ params, searchParams }: PageProps<"/dashboard/content/pages/[id]">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "content:view")) return <NoAccess />;
  const p = await getPageForEdit(actor, (await params).id);
  if (!p) notFound();
  const langParam = str((await searchParams).lang);
  const lang = isLocale(langParam) ? langParam : "en";
  const can = (x: Permission) => hasPermission(actor.permissions, x);
  const images = await listPickerMedia(actor, "IMAGE");
  const status = Object.fromEntries(Object.entries(p.texts).map(([l, t]) => [l, t!.status]));
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link href="/dashboard/content/pages" className={inlineLink}>
          Website pages
        </Link>
      </nav>
      <div>
        <h1 className="text-2xl font-semibold text-admin-900">{p.texts.en?.title ?? p.key}</h1>
        {p.path && (
          <p className="mt-1 text-sm text-grey-500">
            Address: /{lang}
            {p.path}{" "}
            <Link href={`/${lang}${p.path}`} target="_blank" className={inlineLink}>
              Open
            </Link>
          </p>
        )}
      </div>
      <section className="rounded-xl border border-grey-200 bg-white p-4 shadow-card">
        <h2 className="mb-3 font-medium text-admin-900">Page settings</h2>
        <PageSettingsForm
          id={p.id}
          heroAssetId={p.heroAssetId}
          gallery={p.gallery}
          status={p.status}
          images={images}
          canPublish={can("content:publish")}
        />
      </section>
      <TranslatePanel kind="page" id={p.id} canEdit={can("content:edit")} />
      <LanguageTabs base={`/dashboard/content/pages/${p.id}`} current={lang} status={status} />
      <DocTextForm
        kind="page"
        id={p.id}
        locale={lang}
        languageName={localeInfo[lang].englishName}
        text={p.texts[lang]}
        source={p.texts.en}
        canEdit={can("content:edit")}
        canPublish={can("content:publish")}
        legal={p.template === "LEGAL"}
      />
    </div>
  );
}
