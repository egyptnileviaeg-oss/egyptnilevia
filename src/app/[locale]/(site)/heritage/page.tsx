import type { Metadata } from "next";
import { cmsPageMetadata, ThemeRoute } from "@/components/public/ContentPages";

export function generateMetadata(): Promise<Metadata> {
  return cmsPageMetadata("heritage", "/heritage");
}

export default ThemeRoute({ theme: "heritage" });
