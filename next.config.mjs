import { HTML_LIMITED_BOTS } from "./html-limited-bots.mjs";

/**
 * Plain JavaScript on purpose: Hostinger's build servers have glibc 2.28, too old for Next.js's native
 * compiler, so Next falls back to its WebAssembly compiler, and a TypeScript config file then fails to
 * load there (D-050). `@next/swc-wasm-nodejs` is installed so that fallback needs no download.
 *
 * @type {import("next").NextConfig}
 */
const nextConfig = {
  cacheComponents: true,
  poweredByHeader: false,
  htmlLimitedBots: HTML_LIMITED_BOTS,
  images: { minimumCacheTTL: 2678400, formats: ["image/avif", "image/webp"] },
  partialPrefetching: true,
  // Travellers send transfer receipts through a server action (PAYMENT_PROOF_MAX_MB, at most 9 MB).
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
  // Security headers on every response (D-066, SECURITY.md). Staging sites also set SITE_NOINDEX=true
  // so search engines never index them (DEPLOYMENT.md).
  // MCP Server Card (SEP-1649) for AI agents; the endpoint itself is /api/mcp.
  async rewrites() {
    return [{ source: "/.well-known/mcp/server-card.json", destination: "/api/mcp-card" }];
  },
  async headers() {
    const https = (process.env.APP_URL ?? "").startsWith("https://");
    const security = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      // Other sites that open or are opened by ours cannot reach into the window; payment pop-ups still work.
      { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
      {
        key: "Permissions-Policy",
        value: 'camera=(), microphone=(), geolocation=(), payment=(self "https://www.paypal.com")',
      },
      {
        key: "Content-Security-Policy",
        value: `frame-ancestors 'self'; base-uri 'self'; object-src 'none'${https ? "; upgrade-insecure-requests" : ""}`,
      },
      ...(https ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
      ...(process.env.SITE_NOINDEX === "true" ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] : []),
    ];
    return [
      { source: "/:path*", headers: security },
      // The dashboard service worker must always be fetched fresh so updates reach staff quickly.
      {
        source: "/brand/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }],
      },
      {
        source: "/icons/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }],
      },
      { source: "/dashboard-sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default nextConfig;
