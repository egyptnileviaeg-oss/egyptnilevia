import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { env } from "@/server/env";
import { safeEqual } from "@/server/modules/security/tokens";

/**
 * The statistics cookie (D-075), set only after the visitor allows statistics. It is signed by the server
 * and unreadable to scripts, so visitors, sessions and traffic sources cannot be made up by the browser.
 * It holds random numbers only; the database stores keyed hashes of them.
 */
export const STATS_COOKIE = "nlv_stats";
/** Thirteen months from the first visit, never extended. */
export const COOKIE_SECONDS = 395 * 86_400;
export const SESSION_IDLE_MS = 30 * 60_000;

export const SOURCES = {
  direct: "Direct",
  search: "Organic search",
  social: "Social",
  referral: "Referral",
  campaign: "Campaign",
} as const;
export type Source = keyof typeof SOURCES;

export type VisitorState = {
  /** visitor */ v: string;
  /** cookie created, ms */ c: number;
  /** session */ s: string;
  /** last seen, ms */ l: number;
  /** first ever session */ n: boolean;
  /** traffic source of the session */ src: Source;
  /** referring website of the session */ ref: string | null;
};

const mac = (purpose: string, value: string) =>
  createHmac("sha256", env().BETTER_AUTH_SECRET).update(`analytics:${purpose}:${value}`).digest("base64url");

export const pseudonym = (purpose: "visitor" | "session" | "ip", value: string) => mac(purpose, value).slice(0, 24);

export function sealVisitor(state: VisitorState): string {
  const body = Buffer.from(JSON.stringify(state)).toString("base64url");
  return `${body}.${mac("cookie", body)}`;
}

export function openVisitor(cookie: string | undefined, now: number): VisitorState | null {
  const [body, signature] = cookie?.split(".") ?? [];
  if (!body || !signature || !safeEqual(signature, mac("cookie", body))) return null;
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString()) as VisitorState;
    return now - s.c < COOKIE_SECONDS * 1000 ? s : null;
  } catch {
    return null;
  }
}

export const newId = () => randomBytes(12).toString("base64url");

const SEARCH = /(^|\.)(google|bing|yahoo|duckduckgo|yandex|baidu|ecosia|qwant|startpage|naver|seznam|sogou|so|ask|aol|brave)\.[a-z.]{2,6}$/;
const SOCIAL =
  /(^|\.)(facebook\.com|fb\.com|fb\.me|instagram\.com|t\.co|x\.com|twitter\.com|tiktok\.com|youtube\.com|youtu\.be|pinterest\.[a-z.]+|linkedin\.com|lnkd\.in|reddit\.com|vk\.com|ok\.ru|t\.me|telegram\.org|whatsapp\.com|wa\.me|snapchat\.com|threads\.net|threads\.com|weibo\.com|xiaohongshu\.com)$/;
/** Google and Yahoo services that are not the search engine. */
const NOT_SEARCH = /^(mail|accounts|docs|drive|sites|translate|calendar|news)\./;

/** Where a visit came from. Campaign links (utm_medium for ads and email, or an ad click id) win over the referrer. */
export function classifySource(input: {
  referrer?: string | null;
  medium?: string | null;
  campaignSource?: string | null;
  ownHosts: ReadonlySet<string>;
}): { src: Source; ref: string | null } {
  let host: string | null = null;
  try {
    const url = new URL(input.referrer ?? "");
    // Android apps send android-app://package; the package name stands in for the host.
    if (/^(https?|android-app):$/.test(url.protocol)) host = url.hostname.toLowerCase().replace(/^www\./, "");
  } catch {}
  if (host && [...input.ownHosts].some((h) => h.replace(/^www\./, "").split(":")[0] === host)) host = null;
  host = host?.slice(0, 120) || null;
  const medium = input.medium?.toLowerCase();
  if (medium === "organic") return { src: "search", ref: input.campaignSource ?? host };
  if (medium && /^(social|social-media|organic-social)$/.test(medium)) return { src: "social", ref: input.campaignSource ?? host };
  if (medium && medium !== "referral") return { src: "campaign", ref: input.campaignSource ?? host };
  if (!host) return { src: "direct", ref: null };
  if (host.startsWith("com.google.android.googlequicksearchbox")) return { src: "search", ref: "google.com" };
  if (/^com\.(facebook|instagram|twitter|zhiliaoapp|whatsapp|linkedin|pinterest)/.test(host)) return { src: "social", ref: host };
  if (SEARCH.test(host) && !NOT_SEARCH.test(host)) return { src: "search", ref: host };
  if (SOCIAL.test(host)) return { src: "social", ref: host };
  return { src: "referral", ref: host };
}

/** Automated visitors are not counted. */
export const isBot = (ua: string | null) =>
  !ua ||
  !/Mozilla\/|Opera/.test(ua) ||
  /bot\b|bot\/|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|monitor|uptime|scan|python|curl|wget|phantom|puppeteer|playwright/i.test(ua);

export function deviceOf(ua: string): "desktop" | "mobile" | "tablet" {
  if (/iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(ua)) return "tablet";
  return /Mobi|iPhone|iPod|Android/i.test(ua) ? "mobile" : "desktop";
}

export function browserOf(ua: string): string {
  const known: [RegExp, string][] = [
    [/Edg(e|A|iOS)?\//, "Edge"],
    [/OPR\/|Opera/, "Opera"],
    [/SamsungBrowser\//, "Samsung Internet"],
    [/YaBrowser\//, "Yandex"],
    [/FBAN|FBAV|Instagram/, "In-app"],
    [/Firefox\/|FxiOS\//, "Firefox"],
    [/Chrome\/|CriOS\//, "Chrome"],
    [/Safari\//, "Safari"],
  ];
  return known.find(([re]) => re.test(ua))?.[1] ?? "Other";
}
