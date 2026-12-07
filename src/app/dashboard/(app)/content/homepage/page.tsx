import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/modules/auth/session";
import { listHomepageSections, SECTION_TYPES } from "@/server/modules/cms/homepage";
import { listPickerMedia } from "@/server/modules/media/library";
import { getLogosForEdit } from "@/server/modules/cms/brand";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { inlineLink, PageHeader } from "../../ui";
import { HomepageBuilder } from "./HomepageBuilder";

export const metadata: Metadata = { title: "Homepage builder" };

export default async function HomepagePage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "content:view")) return <NoAccess />;
  const [data, images, videos, logos] = await Promise.all([
    listHomepageSections(actor),
    listPickerMedia(actor, "IMAGE"),
    listPickerMedia(actor, "VIDEO"),
    getLogosForEdit(actor),
  ]);
  const copy = Object.fromEntries(Object.entries(SECTION_TYPES).map(([k, v]) => [k, v.copy]));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Homepage builder"
        description={
          <>
            Choose a section on the left to edit its texts, photos and settings; pick the featured tours and
            excursions under Settings. The header and footer logos are the last two entries. Changes are live once saved.{" "}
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
        canEdit={hasPermission(actor.permissions, "content:publish")}
      />
    </div>
  );
}
