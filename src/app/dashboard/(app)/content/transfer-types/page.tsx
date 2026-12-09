import type { Metadata } from "next";
import { CollectionPage } from "../../content/CollectionPage";

export const metadata: Metadata = { title: "Transfer types" };

export default function Page() {
  return <CollectionPage name="transferTypes" path="/dashboard/content/transfer-types" />;
}
