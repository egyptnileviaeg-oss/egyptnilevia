import type { Metadata } from "next";
import { cmsPageMetadata, ThemeRoute } from "@/components/public/ContentPages";

export function generateMetadata(): Promise<Metadata> {
  return cmsPageMetadata("red-sea", "/red-sea");
}

export default ThemeRoute({ theme: "red-sea" });
