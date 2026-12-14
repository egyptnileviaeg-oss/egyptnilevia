import "server-only";
import { createHash } from "node:crypto";
import { localeInfo, type Locale } from "@/i18n/config";
import { env } from "@/server/env";
import { EditError } from "@/server/modules/catalog-admin/errors";

/**
 * AI translation of dashboard texts (D-070). Fields go to the model together, so each one is translated in
 * the context of the whole product or article. The key stays on the server (ANTHROPIC_API_KEY).
 * Formatting marks (##, -, **, [text](url)), numbers, prices, times and URLs must come back unchanged;
 * a field whose numbers or links changed is reported so the editor can check it.
 */
export type Fields = Record<string, string>;

export function translationEnabled() {
  return !!env().ANTHROPIC_API_KEY;
}

export function hashFields(f: Fields): string {
  const keys = Object.keys(f).sort();
  return createHash("sha256")
    .update(JSON.stringify(keys.map((k) => [k, f[k]])))
    .digest("hex")
    .slice(0, 16);
}

const SPLIT_OVER = 5000; // long texts are sent in paragraph groups
const BATCH_CHARS = 9000;

const SYSTEM = `You are the translator of Egypt Nilevia, a premium Egypt travel company (tours, excursions, Nile cruises, travel packages, travel guides).
Translate every value of the JSON object from English into the target language and return the same keys.
Rules:
- Write natural, polished travel copy for travellers, not word-for-word. Keep the meaning and tone.
- Use the established names of Egyptian places and monuments in the target language (Giza Pyramids, Valley of the Kings, Abu Simbel, Karnak, Hurghada, Sharm El Sheikh, Aswan, Luxor…).
- Never change numbers, prices, currency codes (USD), percentages, dates, times, durations, codes, e-mail addresses, phone numbers or URLs.
- Keep formatting exactly: line breaks, empty lines, lines starting with "## ", "### " or "- ", **bold**, *italic*, and links [text](url) where only the text is translated.
- Keep brand names (Egypt Nilevia) and HTML tags unchanged.
- An empty value stays empty.`;

function splitLong(fields: Fields): { parts: Fields; join: Map<string, string[]> } {
  const parts: Fields = {};
  const join = new Map<string, string[]>();
  for (const [k, v] of Object.entries(fields)) {
    if (v.length <= SPLIT_OVER) {
      parts[k] = v;
      continue;
    }
    const keys: string[] = [];
    let buf = "";
    for (const para of v.split(/\n\n/)) {
      if (buf && buf.length + para.length > SPLIT_OVER) {
        keys.push(`${k}#${keys.length}`);
        parts[keys.at(-1)!] = buf;
        buf = "";
      }
      buf = buf ? `${buf}\n\n${para}` : para;
    }
    keys.push(`${k}#${keys.length}`);
    parts[keys.at(-1)!] = buf;
    join.set(k, keys);
  }
  return { parts, join };
}

function batches(fields: Fields): Fields[] {
  const out: Fields[] = [];
  let cur: Fields = {};
  let size = 0;
  for (const [k, v] of Object.entries(fields)) {
    if (size && size + v.length > BATCH_CHARS) {
      out.push(cur);
      cur = {};
      size = 0;
    }
    cur[k] = v;
    size += v.length;
  }
  if (Object.keys(cur).length) out.push(cur);
  return out;
}

async function callModel(batch: Fields, target: Locale, context: string): Promise<Fields> {
  const e = env();
  const keys = Object.keys(batch);
  const language = target === "zh" ? "Simplified Chinese (zh-CN)" : localeInfo[target].englishName;
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": e.ANTHROPIC_API_KEY!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: e.TRANSLATION_MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      tools: [
        {
          name: "save_translation",
          description: `Saves the ${language} translation. Every key of the input must be present.`,
          input_schema: {
            type: "object",
            properties: Object.fromEntries(keys.map((k) => [k, { type: "string" }])),
            required: keys,
          },
        },
      ],
      tool_choice: { type: "tool", name: "save_translation" },
      messages: [
        {
          role: "user",
          content: `Target language: ${language}\nContent: ${context}\n\n${JSON.stringify(batch)}`,
        },
      ],
    }),
    signal: AbortSignal.timeout(170_000),
  }).catch(() => null);
  if (!res) throw new EditError("The translation service did not answer. Try again in a minute.");
  if (!res.ok) {
    const status = res.status;
    if (status === 401 || status === 403) throw new EditError("The translation key (ANTHROPIC_API_KEY) was refused.");
    if (status === 429 || status === 529) throw new EditError("The translation service is busy. Try again in a minute.");
    throw new EditError(`The translation service failed (${status}). Try again.`);
  }
  const body = (await res.json()) as { content?: { type: string; input?: Record<string, unknown> }[] };
  const input = body.content?.find((c) => c.type === "tool_use")?.input ?? {};
  const out: Fields = {};
  for (const k of keys) {
    const v = input[k];
    if (typeof v !== "string" || (batch[k].trim() && !v.trim()))
      throw new EditError("The translation came back incomplete. Try again.");
    out[k] = v;
  }
  return out;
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
    throw new EditError("Automatic translation is off. Add ANTHROPIC_API_KEY to the server settings to turn it on.");
  const todo = Object.fromEntries(Object.entries(fields).filter(([, v]) => v.trim()));
  const { parts, join } = splitLong(todo);
  const done: Fields = {};
  for (const b of batches(parts)) Object.assign(done, await callModel(b, target, context));
  const texts: Fields = {};
  for (const k of Object.keys(fields)) {
    texts[k] = join.has(k) ? join.get(k)!.map((p) => done[p]).join("\n\n") : (done[k] ?? "");
  }
  const check = Object.keys(todo).filter(
    (k) => tokens(todo[k], NUM) !== tokens(texts[k], NUM) || tokens(todo[k], URL) !== tokens(texts[k], URL),
  );
  return { texts, check };
}
