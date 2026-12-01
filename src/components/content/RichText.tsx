import Link from "next/link";
import type { ReactNode } from "react";
import { safeHref } from "@/lib/content/rich-text";
import { cn } from "@/lib/cn";

type Node = {
  type?: unknown;
  text?: unknown;
  attrs?: Record<string, unknown>;
  marks?: unknown;
  content?: unknown;
};

function inline(nodes: unknown, keyPrefix: string): ReactNode[] {
  if (!Array.isArray(nodes)) return [];
  return nodes.map((raw, i) => {
    const n = raw as Node;
    const key = `${keyPrefix}-${i}`;
    if (n.type === "hardBreak") return <br key={key} />;
    if (n.type !== "text" || typeof n.text !== "string") return null;
    let el: ReactNode = n.text;
    for (const m of Array.isArray(n.marks) ? (n.marks as Node[]) : []) {
      if (m.type === "bold") el = <strong className="font-semibold">{el}</strong>;
      else if (m.type === "italic") el = <em>{el}</em>;
      else if (m.type === "link") {
        const href = safeHref(m.attrs?.href);
        if (!href) continue;
        el = href.startsWith("/") ? (
          <Link href={href} className="text-blue-600 underline underline-offset-2">
            {el}
          </Link>
        ) : (
          <a href={href} className="text-blue-600 underline underline-offset-2" rel="noopener noreferrer">
            {el}
          </a>
        );
      }
    }
    return <span key={key}>{el}</span>;
  });
}

function blocks(nodes: unknown, keyPrefix: string): ReactNode[] {
  if (!Array.isArray(nodes)) return [];
  return nodes.map((raw, i) => {
    const n = raw as Node;
    const key = `${keyPrefix}-${i}`;
    switch (n.type) {
      case "paragraph":
        return <p key={key}>{inline(n.content, key)}</p>;
      case "heading":
        return n.attrs?.level === 3 ? (
          <h3 key={key} className="font-display text-2xl text-navy-900">
            {inline(n.content, key)}
          </h3>
        ) : (
          <h2 key={key} className="font-display text-3xl text-navy-900">
            {inline(n.content, key)}
          </h2>
        );
      case "bulletList":
      case "orderedList": {
        const Tag = n.type === "bulletList" ? "ul" : "ol";
        return (
          <Tag key={key} className={cn("space-y-2 ps-6", Tag === "ul" ? "list-disc" : "list-decimal")}>
            {(Array.isArray(n.content) ? (n.content as Node[]) : []).map((item, j) => (
              <li key={`${key}-${j}`}>{blocks(item.content, `${key}-${j}`)}</li>
            ))}
          </Tag>
        );
      }
      default:
        return null; // not on the allow-list
    }
  });
}

/** Renders stored rich text through an allow-list of nodes and marks (D-018). Never uses raw HTML. */
export function RichText({ doc, className }: { doc: unknown; className?: string }) {
  const content = (doc as Node | null)?.content;
  if (!Array.isArray(content) || content.length === 0) return null;
  return (
    <div
      className={cn("space-y-5 text-[1.05rem] leading-relaxed text-charcoal-900 [&_li>p]:inline", className)}
    >
      {blocks(content, "rt")}
    </div>
  );
}
