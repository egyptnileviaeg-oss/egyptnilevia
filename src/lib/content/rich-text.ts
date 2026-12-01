/**
 * Stored rich text (D-018): a small ProseMirror/Tiptap-compatible JSON document. Rendering uses an
 * allow-list (see `components/content/RichText.tsx`); unknown nodes and marks are dropped, never
 * rendered as HTML.
 */
export type RichMark = { type: "bold" | "italic" } | { type: "link"; attrs: { href: string } };
export type RichInline = { type: "text"; text: string; marks?: RichMark[] } | { type: "hardBreak" };
export type RichBlock =
  | { type: "paragraph"; content?: RichInline[] }
  | { type: "heading"; attrs: { level: 2 | 3 }; content?: RichInline[] }
  | { type: "bulletList" | "orderedList"; content: { type: "listItem"; content: RichBlock[] }[] };
export type RichDoc = { type: "doc"; content: RichBlock[] };

/**
 * Builds a document from plain lines, for seeded copy: "## " starts a heading, "### " a subheading,
 * consecutive "- " lines form a bullet list, every other line is a paragraph. `**bold**` is supported.
 */
export function richTextFromLines(lines: string[]): RichDoc {
  const content: RichBlock[] = [];
  let list: { type: "listItem"; content: RichBlock[] }[] | null = null;
  const inline = (text: string): RichInline[] =>
    text
      .split(/(\*\*[^*]+\*\*)/)
      .filter(Boolean)
      .map((part) =>
        part.startsWith("**") && part.endsWith("**")
          ? { type: "text", text: part.slice(2, -2), marks: [{ type: "bold" }] }
          : { type: "text", text: part },
      );
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("- ")) {
      list ??= [];
      list.push({ type: "listItem", content: [{ type: "paragraph", content: inline(line.slice(2)) }] });
      continue;
    }
    if (list) {
      content.push({ type: "bulletList", content: list });
      list = null;
    }
    if (line.startsWith("### "))
      content.push({ type: "heading", attrs: { level: 3 }, content: inline(line.slice(4)) });
    else if (line.startsWith("## "))
      content.push({ type: "heading", attrs: { level: 2 }, content: inline(line.slice(3)) });
    else content.push({ type: "paragraph", content: inline(line) });
  }
  if (list) content.push({ type: "bulletList", content: list });
  return { type: "doc", content };
}

/** Plain text of a document (search snippets, meta descriptions, reading time). */
export function richTextToPlain(doc: unknown): string {
  const out: string[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const n = node as { type?: string; text?: string; content?: unknown[] };
    if (n.type === "text" && typeof n.text === "string") out.push(n.text);
    if (Array.isArray(n.content)) {
      n.content.forEach(walk);
      if (n.type !== "doc" && n.type !== "text") out.push(" ");
    }
  };
  walk(doc);
  return out.join("").replace(/\s+/g, " ").trim();
}

/** Only http(s), mailto, tel and site-relative links are rendered. */
export function safeHref(href: unknown): string | null {
  if (typeof href !== "string") return null;
  const h = href.trim();
  if (/^(https?:\/\/|mailto:|tel:)/i.test(h)) return h;
  if (h.startsWith("/") && !h.startsWith("//")) return h;
  return null;
}
