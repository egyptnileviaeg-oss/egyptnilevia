/**
 * Crawlers that read titles, canonicals and hreflang only from the first HTML `<head>` (D-079).
 *
 * Next.js streams metadata into `<body>` on dynamic pages and lets the browser move it. Its own list of crawlers
 * that get a finished `<head>` has no AI search crawlers, and setting `htmlLimitedBots` replaces that list, so it
 * is repeated here; tests/unit/html-limited-bots.test.ts fails when a Next.js update changes it.
 *
 * Do not use `.*`: matched requests skip the prerendered shell, which would slow every page for every visitor.
 * Googlebot is left out on purpose, because it runs JavaScript and reads streamed metadata.
 */
export const NEXT_DEFAULT_BOTS =
  /[\w-]-Google|Google-[\w-]|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight/i;

/** AI search and answer crawlers, which do not run JavaScript. */
export const AI_BOTS =
  /GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-SearchBot|Claude-User|PerplexityBot|Perplexity-User/;

export const HTML_LIMITED_BOTS = new RegExp(`${NEXT_DEFAULT_BOTS.source}|${AI_BOTS.source}`, "i");
