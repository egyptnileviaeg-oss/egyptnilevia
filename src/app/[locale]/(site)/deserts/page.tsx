import type { Metadata } from "next";
import { cmsPageMetadata, ThemeRoute } from "@/components/public/ContentPages";

export function generateMetadata(): Promise<Metadata> {
  return cmsPageMetadata("deserts", "/deserts");
}

export default ThemeRoute({ theme: "deserts" });
