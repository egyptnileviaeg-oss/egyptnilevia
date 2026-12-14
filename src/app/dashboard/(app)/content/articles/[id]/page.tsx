import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, localeInfo } from "@/i18n/config";
import { requireStaff } from "@/server/modules/auth/session";
import { articleFormOptions, getArticleForEdit } from "@/server/modules/cms/documents";
import { listPickerMedia } from "@/server/modules/media/library";
import { hasPermission, type Permission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../../NoAccess";
import { inlineLink, str } from "../../../ui";
import { ArticleSettingsForm, ArticleStatusPanel, DocTextForm } from "../../DocEditor";
import { LanguageTabs } from "../../LanguageTabs";
import { TranslatePanel } from "../../../TranslatePanel";

export const metadata: Metadata = { title: "Edit article" };

export default async function EditArticle({
  params,
  searchParams,
}: PageProps<"/dashboard/content/articles/[id]">) {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "content:view")) return <NoAccess />;
  const a = await getArticleForEdit(actor, (await params).id);
  if (!a) notFound();
  const langParam = str((await searchParams).lang);
  const lang = isLocale(langParam) ? langParam : "en";
  const can = (x: Permission) => hasPermission(actor.permissions, x);
  const [options, images] = await Promise.all([articleFormOptions(), listPickerMedia(actor, "IMAGE")]);
  const status = Object.fromEntries(Object.entries(a.texts).map(([l, t]) => [l, t!.status]));
  const live = a.texts[lang]?.status === "PUBLISHED" && a.status === "PUBLISHED";
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link href="/dashboard/content/articles" className={inlineLink}>
          Blog articles
        </Link>
      </nav>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          <div>
            <h1 className="text-2xl font-semibold text-admin-900">
              {a.texts.en?.title ?? Object.values(a.texts)[0]?.title ?? "New article"}
            </h1>
            {live && (
              <Link
                href={`/${lang}/blog/${a.texts[lang]!.slug}`}
                target="_blank"
                className={`${inlineLink} text-sm`}
              >
                Open on the website
              </Link>
            )}
          </div>
          <TranslatePanel kind="article" id={a.id} canEdit={can("content:edit")} />
          <LanguageTabs base={`/dashboard/content/articles/${a.id}`} current={lang} status={status} />
          <DocTextForm
            kind="article"
            id={a.id}
            locale={lang}
            languageName={localeInfo[lang].englishName}
            text={a.texts[lang]}
            source={a.texts.en}
            canEdit={can("content:edit")}
            canPublish={can("content:publish")}
          />
        </div>
        <div className="flex flex-col gap-6">
          <ArticleStatusPanel
            id={a.id}
            status={a.status}
            publishAt={a.publishAt}
            canPublish={can("content:publish")}
          />
          <section className="rounded-xl border border-grey-200 bg-white p-4 shadow-card">
            <h2 className="mb-3 font-medium text-admin-900">Settings</h2>
            <ArticleSettingsForm a={a} options={options} images={images} canEdit={can("content:edit")} />
          </section>
        </div>
      </div>
    </div>
  );
}
