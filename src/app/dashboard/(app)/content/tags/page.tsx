import type { Metadata } from "next";
import { CollectionPage } from "../../content/CollectionPage";

export const metadata: Metadata = { title: "Travel guide tags" };

export default function Page() {
  return <CollectionPage name="tags" path="/dashboard/content/tags" />;
}
