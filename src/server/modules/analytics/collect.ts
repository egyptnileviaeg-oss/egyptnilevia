import "server-only";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { cairoDate } from "@/server/modules/booking/time";
import { consumeRateLimit } from "@/server/modules/security/rate-limit";
import { resolvePageCached } from "./pages";
import {
  browserOf,
  classifySource,
  deviceOf,
  isBot,
  newId,
  openVisitor,
  pseudonym,
  sealVisitor,
  SESSION_IDLE_MS,
  type VisitorState,
} from "./visitor";

/**
 * Records page views sent by consenting browsers (D-073). The browser says only which address it shows;
 * everything a report uses (page, title, language, device, visitor, time) is decided here.
 */
const label = z
  .string()
  .regex(/^[\w.-]{1,40}$/)
  .nullish()
  .catch(null);
const viewId = z.string().regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
export const viewPayload = z.object({
  view: z
    .object({
      id: viewId,
      path: z.string().startsWith("/").max(600),
      category: z.string().max(64).nullish(),
      referrer: z.string().max(2000).nullish().catch(null),
      source: label,
      medium: label,
    })
    .optional(),
  /** Seconds an earlier view was visible on screen. */
  engaged: z.object({ id: viewId, seconds: z.number().int().min(1).max(86_400) }).optional(),
});
export type ViewPayload = z.infer<typeof viewPayload>;

/** One visitor's repeat views of the same page: closer together than this are one view… */
const REPEAT_MS = 5_000;
/** …and after this many in one day they stop counting. */
const REPEAT_MAX_PER_DAY = 20;
const MAX_ENGAGED = 30 * 60;
const NEW_VISITORS = { limit: 60, windowSeconds: 3600 };

/** Requests per address and minute, kept in memory so that counting a view costs no extra database write. */
const PER_MINUTE = 120;
let windowStart = 0;
const hits = new Map<string, number>();
function overLimit(key: string, now: number) {
  if (now - windowStart > 60_000 || hits.size > 20_000) {
    hits.clear();
    windowStart = now;
  }
  const n = (hits.get(key) ?? 0) + 1;
  hits.set(key, n);
  return n > PER_MINUTE;
}

export type Outcome = "recorded" | "engaged" | "duplicate" | "ignored" | "limited";

export async function recordView(
  payload: ViewPayload,
  ctx: { cookie?: string; ua: string | null; ip: string | null; ownHosts: ReadonlySet<string>; now?: Date },
): Promise<{ outcome: Outcome; cookie?: string }> {
  const now = ctx.now ?? new Date();
  const ms = now.getTime();
  if (isBot(ctx.ua)) return { outcome: "ignored" };
  const ip = pseudonym("ip", ctx.ip ?? "unknown");
  if (overLimit(ip, ms)) return { outcome: "limited" };
  const known = openVisitor(ctx.cookie, ms);

  if (payload.engaged && known) {
    const { id, seconds } = payload.engaged;
    // Never more than the time that has really passed since the view, and only for the visitor's own views.
    await db.$executeRaw`
      UPDATE page_view
      SET engagedSeconds = GREATEST(COALESCE(engagedSeconds, 0),
        LEAST(${seconds}, ${MAX_ENGAGED}, GREATEST(0, TIMESTAMPDIFF(SECOND, at, ${now}) + 1)))
      WHERE viewKey = ${id} AND visitorId = ${pseudonym("visitor", known.v)}`;
  }
  const view = payload.view;
  if (!view) return { outcome: payload.engaged && known ? "engaged" : "ignored" };

  const page = await resolvePageCached(view.path, view.category);
  if (!page) return { outcome: "ignored" };

  let state: VisitorState;
  let isEntry = true;
  if (known && ms - known.l < SESSION_IDLE_MS) {
    state = { ...known, l: ms };
    isEntry = false;
  } else {
    // New visitors per address are limited, so clearing cookies in a loop cannot inflate the figures.
    if (!known && !(await consumeRateLimit(`stats-visitor:${ip}`, NEW_VISITORS))) return { outcome: "limited" };
    const from = classifySource({
      referrer: view.referrer,
      medium: view.medium,
      campaignSource: view.source,
      ownHosts: ctx.ownHosts,
    });
    state = { v: known?.v ?? newId(), c: known?.c ?? ms, s: newId(), l: ms, n: !known, ...from };
  }
  const cookie = sealVisitor(state);
  const visitorId = pseudonym("visitor", state.v);
  const day = new Date(`${cairoDate(now)}T00:00:00Z`);

  if (known) {
    const earlier = await db.pageView.findMany({
      where: { visitorId, day, pageKey: page.pageKey },
      select: { at: true, locale: true },
      orderBy: { id: "desc" },
      take: REPEAT_MAX_PER_DAY,
    });
    const last = earlier[0];
    if (
      earlier.length >= REPEAT_MAX_PER_DAY ||
      (last && last.locale === page.locale && ms - last.at.getTime() < REPEAT_MS)
    )
      return { outcome: "duplicate", cookie };
  }
  try {
    await db.pageView.create({
      data: {
        viewKey: view.id,
        at: now,
        day,
        pageKey: page.pageKey,
        pageType: page.pageType,
        contentId: page.contentId,
        title: page.title,
        path: page.path,
        locale: page.locale,
        visitorId,
        sessionId: pseudonym("session", state.s),
        isEntry,
        isNewVisitor: state.n,
        source: state.src,
        referrerHost: state.ref,
        device: deviceOf(ctx.ua!),
        browser: browserOf(ctx.ua!),
      },
      select: { id: true },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return { outcome: "duplicate" };
    throw e;
  }
  return { outcome: "recorded", cookie };
}
