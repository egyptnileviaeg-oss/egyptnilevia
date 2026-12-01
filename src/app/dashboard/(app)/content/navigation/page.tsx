import type { Metadata } from "next";
import { CollectionPage } from "../../content/CollectionPage";

export const metadata: Metadata = { title: "Navigation menus" };

export default function Page() {
  return <CollectionPage name="navigation" path="/dashboard/content/navigation" />;
}
