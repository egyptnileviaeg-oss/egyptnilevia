import { locales } from "@/i18n/config";
import { siteUrl } from "@/lib/seo";

/** Private areas stay out of search engines; everything else is crawlable. Content-Signal states how content may be used. */
export function GET() {
  const body =
    process.env.SITE_NOINDEX === "true"
      ? "User-agent: *\nDisallow: /\n"
      : [
          "User-agent: *",
          "Content-Signal: search=yes, ai-input=yes, ai-train=no",
          "Allow: /",
          "Disallow: /dashboard",
          "Disallow: /api",
          ...locales.flatMap((l) =>
            [
              "account",
              "customer",
              "book",
              "pay",
              "login",
              "register",
              "forgot-password",
              "reset-password",
              "saved",
              "newsletter",
              "search",
            ].map((p) => `Disallow: /${l}/${p}`),
          ),
          "",
          `Sitemap: ${siteUrl("/sitemap.xml")}`,
          "",
        ].join("\n");
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
