import type { Metadata } from "next";
import { cmsPageMetadata, ThemeRoute } from "@/components/public/ContentPages";

/** The record is checked before rendering (D-035); unknown addresses are answered with a 404 by the proxy. */
export const instant = false;

export function generateMetadata(): Promise<Metadata> {
  return cmsPageMetadata("the-nile", "/the-nile");
}

export default ThemeRoute({ theme: "the-nile" });
