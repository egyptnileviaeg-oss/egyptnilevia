import { connection } from "next/server";
import { readLlmsIndex } from "@/server/modules/public/queries";
import { siteUrl } from "@/lib/seo";

/** llms.txt: a Markdown summary of the site for AI agents; also served for the homepage when Markdown is requested. */
export async function GET() {
  await connection();
  const u = (p: string) => siteUrl(`/en${p}`);
  const { products, destinations } = await readLlmsIndex();
  const line = (title: string, url: string, note?: string | null) =>
    `- [${title}](${url})${note ? `: ${note.replace(/\s+/g, " ").trim()}` : ""}`;
  const list = (type: string, path: string) =>
    products
      .filter((p) => p.product.type === type)
      .map((p) => line(p.title, u(`/${path}/${p.slug}`), p.summary));
  const md = [
    "# Egypt Nilevia",
    "",
    "> Premium Egypt tour operator: private tours, day excursions, Nile cruises and premium transfers across Cairo, Luxor, Aswan, Hurghada, Sharm El Sheikh and more. Prices in US dollars. Site available in 10 languages (en, ar, ru, it, de, zh, es, fr, pt, tr) under /{language}/.",
    "",
    "## Key pages",
    line("Home", u("")),
    line("Tours", u("/tours")),
    line("Excursions", u("/excursions")),
    line("Nile cruises", u("/nile-cruises")),
    line("Premium transfers", u("/premium-transfers")),
    line("Destinations", u("/destinations")),
    line("Tailor-made tours", u("/tailor-made-tours")),
    line("How to pay", u("/how-to-pay")),
    line("FAQ", u("/faq")),
    line("Blog", u("/blog")),
    line("About us", u("/about")),
    line("Contact", u("/contact")),
    "",
    "## Destinations",
    ...destinations.map((d) => line(d.name, u(`/destinations/${d.slug}`))),
    "",
    "## Tours",
    ...list("TOUR", "tours"),
    "",
    "## Excursions",
    ...list("EXCURSION", "excursions"),
    "",
  ].join("\n");
  return new Response(md, { headers: { "Content-Type": "text/markdown; charset=utf-8", Vary: "Accept" } });
}
