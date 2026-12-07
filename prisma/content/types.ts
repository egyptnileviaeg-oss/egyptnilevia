/**
 * Original Egypt Nilevia copy seeded once per language (Q2: own wording; Q7: built translations are final).
 * Staff edits made later in the dashboard are never overwritten by the seed.
 */
export type DestinationCopy = { intro: string; bestTime: string; body: string[] };
export type PageCopy = { title: string; description: string; body: string[] };

export type SeedContent = {
  home: {
    intro: { eyebrow: string; title: string; body: string };
    featuredTours: { title: string; intro: string; linkLabel: string };
    featuredExcursions: { title: string; intro: string; linkLabel: string };
    destinations: { title: string; intro: string; linkLabel: string };
    experiences: { title: string; intro: string };
    reviews: { title: string; intro: string };
    tailorMade: { title: string; body: string; buttonLabel: string };
    journal: { title: string; intro: string; linkLabel: string };
  };
  destinations: Record<
    "cairo" | "luxor" | "aswan" | "alexandria" | "hurghada" | "marsa-alam" | "sharm-el-sheikh" | "el-gouna",
    DestinationCopy
  >;
  pages: Record<"about" | "how-to-pay" | "heritage" | "the-nile" | "deserts" | "red-sea", PageCopy>;
  articleCategories: Record<"heritage" | "the-nile" | "deserts" | "red-sea", string>;
};

/** D-067: the Facts page and the legal pages, keyed by page key. Seeded once; legal texts await legal review. */
export type ExtraPageKey =
  | "facts"
  | "legal-privacy-policy"
  | "legal-terms-of-service"
  | "legal-cookie-policy"
  | "legal-disclaimer"
  | "legal-refunds-and-cancellation"
  | "legal-cookie-preferences";
export type ExtraPages = Record<ExtraPageKey, PageCopy>;
