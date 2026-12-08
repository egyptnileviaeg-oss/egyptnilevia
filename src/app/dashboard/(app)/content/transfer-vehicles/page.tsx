import type { Metadata } from "next";
import { CollectionPage } from "../../content/CollectionPage";

export const metadata: Metadata = { title: "Transfer vehicles" };

export default function Page() {
  return <CollectionPage name="transferVehicles" path="/dashboard/content/transfer-vehicles" />;
}
