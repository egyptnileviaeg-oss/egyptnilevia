import type { Metadata } from "next";
import { cmsPageMetadata, ThemeRoute } from "@/components/public/ContentPages";

export function generateMetadata(): Promise<Metadata> {
  return cmsPageMetadata("the-nile", "/the-nile");
}

export default ThemeRoute({ theme: "the-nile" });
