import type { Metadata } from "next";
import { CollectionPage } from "../../content/CollectionPage";

export const metadata: Metadata = { title: "Promotional banners" };

export default function Page() {
  return <CollectionPage name="banners" path="/dashboard/marketing/banners" />;
}
