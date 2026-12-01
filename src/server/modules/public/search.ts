import type { ArticleCard, DestinationCard, ProductCard } from "./queries";

/** Case- and accent-insensitive text used for matching in every script (Latin, Arabic, Cyrillic, Han). */
export function normalizeText(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase().replace(/\s+/g, " ").trim();
}

/** Every word of the query must appear in the record's text. Title matches rank before text matches. */
function rank<T>(items: T[], terms: string[], title: (x: T) => string, rest: (x: T) => (string | null | undefined)[]) {
  return items
    .map((item) => {
      const head = normalizeText(title(item));
      const body = normalizeText([head, ...rest(item)].filter(Boolean).join(" "));
      if (!terms.every((t) => body.includes(t))) return null;
      return { item, score: terms.filter((t) => head.includes(t)).length };
    })
    .filter((x): x is { item: T; score: number } => x !== null)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item);
}

export function searchContent(
  query: string,
  data: { products: ProductCard[]; destinations: DestinationCard[]; articles: ArticleCard[] },
) {
  const terms = normalizeText(query.slice(0, 100)).split(" ").filter(Boolean);
  if (terms.length === 0) return { tours: [], excursions: [], destinations: [], articles: [], total: 0 };
  const products = rank(data.products, terms, (p) => p.title, (p) => [p.summary, p.destination?.name]);
  const result = {
    tours: products.filter((p) => p.type === "TOUR"),
    excursions: products.filter((p) => p.type === "EXCURSION"),
    destinations: rank(data.destinations, terms, (d) => d.name, (d) => [d.intro]),
    articles: rank(data.articles, terms, (a) => a.title, (a) => [a.excerpt]),
  };
  return { ...result, total: products.length + result.destinations.length + result.articles.length };
}
