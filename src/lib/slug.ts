/**
 * URL slugs for localized pages. Letters of every script are kept (Arabic, Cyrillic and Chinese slugs
 * work in URLs); accents are removed from Latin letters; everything else becomes a single hyphen.
 */
export const SLUG_PATTERN = /^[\p{Ll}\p{Lo}\p{Mn}\p{N}]+(?:-[\p{Ll}\p{Lo}\p{Mn}\p{N}]+)*$/u;

export function slugify(text: string): string {
  return (
    text
      .normalize("NFC")
      // Accents are removed from Latin letters only: Arabic hamza or Russian й are letters, not decoration.
      .replace(/\p{Script=Latin}/gu, (c) => c.normalize("NFKD").replace(/[\u0300-\u036f]/g, ""))
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 120)
      .replace(/-+$/, "")
  );
}

export function isSlug(value: string): boolean {
  return value.length <= 160 && SLUG_PATTERN.test(value);
}
