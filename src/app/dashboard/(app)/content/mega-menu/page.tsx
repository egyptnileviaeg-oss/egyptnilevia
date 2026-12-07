import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/server/modules/auth/session";
import { getMegaMenuForEdit } from "@/server/modules/cms/mega-menu";
import { listPickerMedia } from "@/server/modules/media/library";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { NoAccess } from "../../NoAccess";
import { inlineLink, PageHeader } from "../../ui";
import { MegaMenuManager } from "./MegaMenuManager";

export const metadata: Metadata = { title: "Tours mega menu" };

export default async function MegaMenuPage() {
  const { actor } = await requireStaff();
  if (!hasPermission(actor.permissions, "content:view")) return <NoAccess />;
  const [data, images] = await Promise.all([getMegaMenuForEdit(actor), listPickerMedia(actor, "IMAGE")]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Tours mega menu"
        description={
          <>
            Choose the featured experiences shown when a desktop visitor opens <strong>Tours</strong> in the website header. These are separate from the homepage&rsquo;s featured tours (set on each product). Only published experiences appear.{" "}
            <Link href="/en" target="_blank" className={inlineLink}>
              Open the website
            </Link>
          </>
        }
      />
      <MegaMenuManager config={data.config} products={data.products} images={images} canEdit={hasPermission(actor.permissions, "content:publish")} />
    </div>
  );
}
