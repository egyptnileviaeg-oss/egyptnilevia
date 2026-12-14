import "server-only";
import { createHash } from "node:crypto";
import type { Locale } from "@/i18n/config";
import { env } from "@/server/env";
import { EditError } from "@/server/modules/catalog-admin/errors";

/**
 * Machine translation of dashboard texts with DeepL (D-071). The key stays on the server (DEEPL_API_KEY;
 * free keys end in ":fx" and use the free endpoint). Each field is sent as HTML built from the dashboard's
 * text format, so headings, bullets, bold, italics and links come back unchanged; the product or article
 * title goes along as context. Numbers or links that changed are reported so the editor can check them.
 */
export type Fields = Record<string, string>;

export function translationEnabled() {
  return !!env().DEEPL_API_KEY;
}

export function hashFields(f: Fields): string {
  const keys = Object.keys(f).sort();
  return createHash("sha256")
    .update(JSON.stringify(keys.map((k) => [k, f[k]])))
    .digest("hex")
    .slice(0, 16);
}

/** DeepL target codes for the site languages; every site language is supported. */
const TARGET: Record<Exclude<Locale, "en">, string> = {
  ar: "AR", ru: "RU", it: "IT", de: "DE", zh: "ZH-HANS", es: "ES", fr: "FR", pt: "PT-PT", tr: "TR",
};

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const unesc = (t: string) =>
  t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

/** Dashboard text (## heading, - bullet, **bold**, *italic*, [text](url)) → HTML, one <p> per line. */
export function toHtml(text: string): string {
  return text
    .split("\n")
    .map((line) => {
      const m = /^(###\s|##\s|[-•*]\s)?(.*)$/.exec(line)!;
      const cls = m[1]?.startsWith("###") ? "h3" : m[1]?.startsWith("##") ? "h2" : m[1] ? "li" : "p";
      const body = esc(m[2])
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${u.replace(/"/g, "&quot;")}">${t}</a>`)
        .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
        .replace(/\*([^*]+)\*/g, "<i>$1</i>");
      return `<p class="${cls}">${body}</p>`;
    })
    .join("");
}

export function fromHtml(html: string): string {
  const lines = [...html.matchAll(/<p class="(\w+)">([\s\S]*?)<\/p>/g)].map(([, cls, body]) => {
    const inner = unesc(
      body
        .replace(/<a href="([^"]*)">([\s\S]*?)<\/a>/g, (_, u, t) => `[${t}](${u.replace(/&quot;/g, '"')})`)
        .replace(/<b>([\s\S]*?)<\/b>/g, "**$1**")
        .replace(/<i>([\s\S]*?)<\/i>/g, "*$1*")
        .replace(/<[^>]+>/g, ""),
    ).trim();
    return (cls === "h2" ? "## " : cls === "h3" ? "### " : cls === "li" ? "- " : "") + inner;
  });
  return lines.join("\n").trim();
}

const MAX_BODY = 100_000; // DeepL accepts up to 128 KiB per request

async function callDeepL(texts: string[], target: Locale, context: string): Promise<string[]> {
  const key = env().DEEPL_API_KEY!;
  const host = key.endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";
  const res = await fetch(`${host}/v2/translate`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `DeepL-Auth-Key ${key}` },
    body: JSON.stringify({
      text: texts,
      source_lang: "EN",
      target_lang: TARGET[target as Exclude<Locale, "en">],
      tag_handling: "html",
      preserve_formatting: true,
      context,
    }),
    signal: AbortSignal.timeout(120_000),
  }).catch(() => null);
  if (!res) throw new EditError("The translation service did not answer. Try again in a minute.");
  if (!res.ok) {
    const s = res.status;
    if (s === 403) throw new EditError("The DeepL key (DEEPL_API_KEY) was refused.");
    if (s === 456) throw new EditError("The DeepL monthly character allowance is used up.");
    if (s === 429 || s >= 500) throw new EditError("The translation service is busy. Try again in a minute.");
    throw new EditError(`The translation service failed (${s}). Try again.`);
  }
  const body = (await res.json()) as { translations?: { text: string }[] };
  if (body.translations?.length !== texts.length) throw new EditError("The translation came back incomplete. Try again.");
  return body.translations.map((t) => t.text);
}

const NUM = /\d+(?:[.,:]\d+)*/g;
const URL = /\]\(([^)\s]+)\)|https?:\/\/[^\s)]+/g;
const tokens = (s: string, re: RegExp) => [...s.matchAll(re)].map((m) => m[1] ?? m[0]).sort().join("|");

/** Translates the non-empty fields. Returns the texts and the keys whose numbers or links changed. */
export async function translateFields(
  fields: Fields,
  target: Locale,
  context: string,
): Promise<{ texts: Fields; check: string[] }> {
  if (!translationEnabled())
    throw new EditError("Automatic translation is off. Add DEEPL_API_KEY to the server settings to turn it on.");
  if (target === "en") throw new EditError("Unknown language.");
  const keys = Object.keys(fields).filter((k) => fields[k].trim());
  const html = keys.map((k) => toHtml(fields[k]));
  const out: string[] = [];
  for (let i = 0; i < html.length; ) {
    let size = 0;
    let j = i;
    while (j < html.length && j - i < 50 && (j === i || size + html[j].length < MAX_BODY)) size += html[j++].length;
    out.push(...(await callDeepL(html.slice(i, j), target, context)));
    i = j;
  }
  const texts: Fields = Object.fromEntries(Object.keys(fields).map((k) => [k, ""]));
  keys.forEach((k, n) => (texts[k] = fromHtml(out[n])));
  const check = keys.filter(
    (k) => tokens(fields[k], NUM) !== tokens(texts[k], NUM) || tokens(fields[k], URL) !== tokens(texts[k], URL),
  );
  return { texts, check };
}
