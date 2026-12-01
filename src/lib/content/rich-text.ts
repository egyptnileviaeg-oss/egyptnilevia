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
 * consecutive "- " lines form a bullet list, every other line is a paragraph. `**bold**`, `*italic*` and
 * `[text](/path or https://…)` links are supported.
 */
export function richTextFromLines(lines: string[]): RichDoc {
  const content: RichBlock[] = [];
  let list: { type: "listItem"; content: RichBlock[] }[] | null = null;
  const inline = (text: string): RichInline[] =>
    text
      .split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\)|\*[^*\s][^*]*\*)/)
      .filter(Boolean)
      .map((part): RichInline => {
        if (part.startsWith("**") && part.endsWith("**"))
          return { type: "text", text: part.slice(2, -2), marks: [{ type: "bold" }] };
        const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
        if (link) {
          const href = safeHref(link[2]);
          return href ? { type: "text", text: link[1]!, marks: [{ type: "link", attrs: { href } }] } : { type: "text", text: link[1]! };
        }
        if (part.length > 2 && part.startsWith("*") && part.endsWith("*"))
          return { type: "text", text: part.slice(1, -1), marks: [{ type: "italic" }] };
        return { type: "text", text: part };
      });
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

/** The editable plain form of a document: the inverse of `richTextFromLines` (dashboard text areas). */
function markText(i: { text: string; marks?: RichMark[] }): string {
  let out = i.text;
  for (const m of i.marks ?? []) {
    if (m.type === "bold") out = `**${out}**`;
    else if (m.type === "italic") out = `*${out}*`;
    else if (m.type === "link") out = `[${out}](${m.attrs.href})`;
  }
  return out;
}

export function richTextToLines(doc: unknown): string {
  if (!doc || typeof doc !== "object" || !Array.isArray((doc as RichDoc).content)) return "";
  const inline = (content: RichInline[] | undefined) =>
    (content ?? [])
      .map((i) =>
        i.type === "hardBreak" ? " " : markText(i),
      )
      .join("");
  const out: string[] = [];
  for (const block of (doc as RichDoc).content) {
    if (block.type === "paragraph") out.push(inline(block.content));
    else if (block.type === "heading")
      out.push(`${block.attrs.level === 3 ? "###" : "##"} ${inline(block.content)}`);
    else if (block.type === "bulletList" || block.type === "orderedList")
      out.push(
        block.content
          .map(
            (item) =>
              `- ${item.content.map((b) => ("content" in b && b.type !== "bulletList" && b.type !== "orderedList" ? inline(b.content as RichInline[]) : "")).join(" ")}`,
          )
          .join("\n"),
      );
  }
  return out.filter(Boolean).join("\n\n");
}

/** A document from a dashboard text area, or null when it is empty. */
export function richTextFromText(text: string): RichDoc | null {
  const doc = richTextFromLines(text.replace(/\r\n/g, "\n").split("\n"));
  return doc.content.length > 0 ? doc : null;
}
