import type { Metadata } from "next";
import { CollectionPage } from "../../content/CollectionPage";

export const metadata: Metadata = { title: "Authors" };

export default function Page() {
  return <CollectionPage name="authors" path="/dashboard/content/authors" />;
}
