import type { Metadata } from "next";
import { CollectionPage } from "../../content/CollectionPage";

export const metadata: Metadata = { title: "FAQs" };

export default function Page() {
  return <CollectionPage name="faqs" path="/dashboard/content/faqs" />;
}
