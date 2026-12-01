/** Rough browser/OS label for the "signed-in devices" list. Never used for security decisions. */
export function describeUserAgent(ua: string | null | undefined): { browser: string; os: string } | null {
  if (!ua) return null;
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\/|Opera/.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\/|CriOS\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : null;
  const os = /iPhone|iPad|iPod/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X|Macintosh/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : null;
  if (!browser || !os) return null;
  return { browser, os };
}

/** Only same-site paths under the given prefix are accepted as post-login destinations (no open redirects). */
export function safeNextPath(next: string | null | undefined, prefix: string, fallback: string): string {
  if (!next || !next.startsWith(prefix) || next.startsWith("//") || /[\\\r\n]/.test(next)) return fallback;
  try {
    const url = new URL(next, "https://placeholder.invalid");
    return url.origin === "https://placeholder.invalid" ? `${url.pathname}${url.search}` : fallback;
  } catch {
    return fallback;
  }
}
