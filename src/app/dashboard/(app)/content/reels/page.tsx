import type { Metadata } from "next";
import { CollectionPage } from "../../content/CollectionPage";

export const metadata: Metadata = { title: "Reels and videos" };

export default function Page() {
  return <CollectionPage name="reels" path="/dashboard/content/reels" />;
}
