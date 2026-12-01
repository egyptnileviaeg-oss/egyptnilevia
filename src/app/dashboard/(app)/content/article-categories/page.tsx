import type { Metadata } from "next";
import { CollectionPage } from "../../content/CollectionPage";

export const metadata: Metadata = { title: "Travel guide categories" };

export default function Page() {
  return <CollectionPage name="article-categories" path="/dashboard/content/article-categories" />;
}
