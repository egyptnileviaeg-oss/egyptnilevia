import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { siteUrl } from "@/lib/seo";

/** Private areas stay out of search engines; everything else is crawlable. */
export default function robots(): MetadataRoute.Robots {
  // Staging (SITE_NOINDEX=true): nothing may be crawled.
  if (process.env.SITE_NOINDEX === "true") return { rules: [{ userAgent: "*", disallow: "/" }] };
  const privatePaths = [
    "account",
    "login",
    "register",
    "forgot-password",
    "reset-password",
    "saved",
    "newsletter",
    "search",
  ];
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/dashboard", "/api", ...locales.flatMap((l) => privatePaths.map((p) => `/${l}/${p}`))],
      },
    ],
    sitemap: siteUrl("/sitemap.xml"),
  };
}
