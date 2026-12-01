/**
 * Plain JavaScript on purpose: Hostinger's build servers have glibc 2.28, too old for Next.js's native
 * compiler, so Next falls back to its WebAssembly compiler, and a TypeScript config file then fails to
 * load there (D-050). `@next/swc-wasm-nodejs` is installed so that fallback needs no download.
 *
 * @type {import("next").NextConfig}
 */
const nextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Travellers send transfer receipts through a server action (PAYMENT_PROOF_MAX_MB, at most 9 MB).
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
  // Staging sites set SITE_NOINDEX=true so search engines never index them (DEPLOYMENT.md).
  async headers() {
    if (process.env.SITE_NOINDEX !== "true") return [];
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default nextConfig;
