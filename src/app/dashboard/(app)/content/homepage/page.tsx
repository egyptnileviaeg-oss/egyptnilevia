import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/modules/auth/session";
import { listHomepageSections, SECTION_TYPES } from "@/server/modules/cms/homepage";
import { listPickerMedia } from "@/server/modules/media/library";
import { getLogosForEdit } from "@/server/modules/cms/brand";
import { getPageHeroesForEdit, PAGE_HERO_SLOTS } from "@/server/modules/cms/page-heroes";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { inlineLink, PageHeader } from "../../ui";
import { HomepageBuilder } from "./HomepageBuilder";

export const metadata: Metadata = { title: "Homepage builder" };

export default async function HomepagePage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "content:view")) return <NoAccess />;
  const [data, images, videos, logos, heroes] = await Promise.all([
    listHomepageSections(actor),
    listPickerMedia(actor, "IMAGE"),
    listPickerMedia(actor, "VIDEO"),
    getLogosForEdit(actor),
    getPageHeroesForEdit(actor),
  ]);
  const copy = Object.fromEntries(Object.entries(SECTION_TYPES).map(([k, v]) => [k, v.copy]));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Homepage builder"
        description={
          <>
            Choose a section on the left to edit its texts, photos and settings; pick the featured tours and
            excursions under Settings. The header and footer logos and the page banner photos are the last entries. Changes are live once saved.{" "}
            <Link href="/en" target="_blank" className={inlineLink}>
              Open the homepage
            </Link>
          </>
        }
      />
      <HomepageBuilder
        {...data}
        copy={copy}
        images={images}
        videos={videos}
        logos={logos}
        heroes={heroes}
        heroSlots={PAGE_HERO_SLOTS}
        canEdit={hasPermission(actor.permissions, "content:publish")}
      />
    </div>
  );
}
