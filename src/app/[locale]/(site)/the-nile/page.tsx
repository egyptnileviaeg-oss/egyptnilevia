import type { Metadata } from "next";
import { cmsPageMetadata, ThemeRoute } from "@/components/public/ContentPages";

/** Blocking route (D-035): a theme not published in this language answers with a real 404. */
export const instant = false;

export function generateMetadata(): Promise<Metadata> {
  return cmsPageMetadata("the-nile", "/the-nile");
}

export default ThemeRoute({ theme: "the-nile" });
