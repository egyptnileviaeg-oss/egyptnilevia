import { describe, expect, it } from "vitest";
import { isSameOrigin } from "@/server/modules/security/same-origin";

const req = (url: string, headers: Record<string, string>) => new Request(url, { method: "POST", headers });

describe("isSameOrigin", () => {
  it("accepts the public host behind a proxy and refuses other sites", () => {
    // Hostinger forwards to an internal host; the browser's Origin is the public domain.
    expect(
      isSameOrigin(
        req("http://127.0.0.1:3000/api/media/upload", {
          origin: "https://shop.example",
          "x-forwarded-host": "shop.example",
        }),
      ),
    ).toBe(true);
    expect(isSameOrigin(req("http://localhost:3000/x", { origin: "http://localhost:3000" }))).toBe(true);
    expect(
      isSameOrigin(
        req("http://127.0.0.1:3000/x", {
          origin: "https://evil.example",
          "x-forwarded-host": "shop.example",
        }),
      ),
    ).toBe(false);
    expect(isSameOrigin(req("http://localhost:3000/x", {}))).toBe(false);
  });
});
