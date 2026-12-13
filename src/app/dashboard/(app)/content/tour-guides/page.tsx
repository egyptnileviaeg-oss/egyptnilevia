import type { Metadata } from "next";
import { CollectionPage } from "../../content/CollectionPage";

export const metadata: Metadata = { title: "Tour guides" };

export default function Page() {
  return <CollectionPage name="tourGuides" path="/dashboard/content/tour-guides" />;
}
