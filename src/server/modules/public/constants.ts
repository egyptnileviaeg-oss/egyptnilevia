/** Option keys shared by the tailor-made form (client labels) and its server validation. */
export const TRAVELLER_STYLES = ["couple", "family", "friends", "solo", "group"] as const;
export const COMFORT_LEVELS = ["comfort", "superior", "luxury"] as const;
export const PACES = ["relaxed", "balanced", "active"] as const;
export const BUDGETS = ["under-1000", "1000-2000", "2000-3500", "3500-5000", "over-5000", "unsure"] as const;

/**
 * Theme pages (footer "Company" group). Each is a THEME Page record with the same key, shows the
 * articles of the article category with that key, and links to the destinations where the theme is lived.
 */
export const THEMES = {
  heritage: { destinations: ["cairo", "luxor", "aswan", "alexandria"] },
  "the-nile": { destinations: ["cairo", "luxor", "aswan"] },
  deserts: { destinations: ["cairo", "hurghada", "marsa-alam"] },
  "red-sea": { destinations: ["hurghada", "el-gouna", "marsa-alam", "sharm-el-sheikh"] },
} as const;
export type ThemeKey = keyof typeof THEMES;

/** Blog articles per list page. */
export const BLOG_PAGE_SIZE = 12;

/** Legal page slugs (footer "Legal" group); each is a LEGAL Page record keyed `legal-<slug>`. */
export const LEGAL_SLUGS = [
  "privacy-policy",
  "terms-of-service",
  "cookie-policy",
  "disclaimer",
  "refunds-and-cancellation",
  "cookie-preferences",
] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];
