import type { Metadata } from "next";
import { CollectionPage } from "../../content/CollectionPage";

export const metadata: Metadata = { title: "Transfer categories" };

export default function Page() {
  return <CollectionPage name="transferCategories" path="/dashboard/content/transfer-categories" />;
}
