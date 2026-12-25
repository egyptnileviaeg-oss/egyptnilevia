import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots";
import { describe, expect, it } from "vitest";
import { HTML_LIMITED_BOTS, NEXT_DEFAULT_BOTS } from "../../html-limited-bots.mjs";

describe("crawlers that get metadata in <head> (D-079)", () => {
  it("still contains the whole default list of the installed Next.js", () => {
    expect(NEXT_DEFAULT_BOTS.source).toBe(HTML_LIMITED_BOT_UA_RE.source);
  });

  it("adds AI search crawlers, and leaves visitors and Googlebot on the fast path", () => {
    for (const ua of ["GPTBot/1.3", "OAI-SearchBot/1.0", "ClaudeBot/1.0", "PerplexityBot/1.0", "bingbot/2.0", "WhatsApp/2.23"])
      expect(HTML_LIMITED_BOTS.test(ua), ua).toBe(true);
    for (const ua of [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    ])
      expect(HTML_LIMITED_BOTS.test(ua), ua).toBe(false);
  });
});
