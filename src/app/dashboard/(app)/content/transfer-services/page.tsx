import type { Metadata } from "next";
import { CollectionPage } from "../../content/CollectionPage";

export const metadata: Metadata = { title: "Transfer services" };

export default function Page() {
  return <CollectionPage name="transferServices" path="/dashboard/content/transfer-services" />;
}
