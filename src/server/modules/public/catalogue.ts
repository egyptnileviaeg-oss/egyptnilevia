import type { ProductCard } from "./queries";

/** Pure catalogue helpers (no database access), shared by the cached queries and unit tests. */

/** Lowest adult (or all-ages) price that is valid today, as a decimal string; null when none applies. */
export function fromPrice(
  tiers: { amount: { toString(): string }; paxType: string | null; validFrom: Date | null; validTo: Date | null }[],
  today = new Date(),
): string | null {
  const day = today.toISOString().slice(0, 10);
  const current = tiers.filter(
    (t) =>
      (t.paxType === null || t.paxType === "ADULT") &&
      (!t.validFrom || t.validFrom.toISOString().slice(0, 10) <= day) &&
      (!t.validTo || t.validTo.toISOString().slice(0, 10) >= day),
  );
  if (current.length === 0) return null;
  return current.map((t) => t.amount.toString()).sort((a, b) => Number(a) - Number(b))[0];
}

export type CatalogueFilters = {
  type: "TOUR" | "EXCURSION";
  q?: string;
  destination?: string;
  category?: string;
  duration?: "half-day" | "full-day" | "multi-day";
  minPrice?: number;
  maxPrice?: number;
  sort?: "recommended" | "price-asc" | "price-desc" | "newest";
  page?: number;
};
export const PAGE_SIZE = 12;

function durationBucket(p: ProductCard): CatalogueFilters["duration"] | null {
  if (p.durationDays && p.durationDays > 1) return "multi-day";
  if (p.durationMinutes != null) return p.durationMinutes <= 300 ? "half-day" : "full-day";
  if (p.durationDays === 1) return "full-day";
  return null;
}

/** Filtering, sorting and paging over the cached card list (the catalogue is hundreds of items, not millions). */
export function applyCatalogueFilters(cards: ProductCard[], f: CatalogueFilters) {
  const q = f.q?.trim().toLocaleLowerCase();
  let list = cards.filter(
    (p) =>
      p.type === f.type &&
      // Nile cruises have their own page; they leave the Tours list unless that category is asked for.
      (f.category === "nile-cruises" || !p.categoryKeys.includes("nile-cruises")) &&
      (!f.destination || p.destinationKeys.includes(f.destination)) &&
      (!f.category || p.categoryKeys.includes(f.category)) &&
      (!f.duration || durationBucket(p) === f.duration) &&
      (f.minPrice == null || (p.fromPrice != null && Number(p.fromPrice) >= f.minPrice)) &&
      (f.maxPrice == null || (p.fromPrice != null && Number(p.fromPrice) <= f.maxPrice)) &&
      (!q || `${p.title} ${p.summary ?? ""}`.toLocaleLowerCase().includes(q)),
  );
  const price = (p: ProductCard) => (p.fromPrice == null ? Number.POSITIVE_INFINITY : Number(p.fromPrice));
  switch (f.sort) {
    case "price-asc":
      list = list.sort((a, b) => price(a) - price(b));
      break;
    case "price-desc":
      // Highest first; experiences without a price stay at the end.
      list = list.sort((a, b) => Number(a.fromPrice == null) - Number(b.fromPrice == null) || price(b) - price(a) || 0);
      break;
    case "newest":
      list = list.sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
      break;
    default:
      list = list.sort(
        (a, b) =>
          Number(b.isFeatured) - Number(a.isFeatured) ||
          (a.featuredOrder ?? 999) - (b.featuredOrder ?? 999) ||
          a.title.localeCompare(b.title),
      );
  }
  const total = list.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);
  return { items: list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total, page, pages };
}

