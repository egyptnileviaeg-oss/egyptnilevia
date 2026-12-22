import { describe, expect, it } from "vitest";
import { isLocale, localeDir, locales } from "@/i18n/config";
import { formatMoney, interpolate } from "@/i18n/format";
import { standardCancellationTerms } from "@/components/public/format";
import { localeFromPathname, negotiateLocale, switchLocalePath } from "@/i18n/negotiate";
import en from "@/i18n/messages/en";
import ar from "@/i18n/messages/ar";
import ru from "@/i18n/messages/ru";
import it_ from "@/i18n/messages/it";
import de from "@/i18n/messages/de";
import zh from "@/i18n/messages/zh";
import es from "@/i18n/messages/es";
import fr from "@/i18n/messages/fr";
import pt from "@/i18n/messages/pt";
import tr from "@/i18n/messages/tr";

const catalogs = { en, ar, ru, it: it_, de, zh, es, fr, pt, tr } as const;

function flatten(obj: object, prefix = ""): Record<string, string> {
  return Object.entries(obj).reduce<Record<string, string>>((acc, [k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") acc[key] = v;
    else Object.assign(acc, flatten(v as object, key));
    return acc;
  }, {});
}
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("message catalogs", () => {
  const base = flatten(en);
  it("has a catalog for every supported locale", () => {
    expect(Object.keys(catalogs).sort()).toEqual([...locales].sort());
  });
  for (const [locale, catalog] of Object.entries(catalogs)) {
    it(`${locale}: same keys as English, no empty strings, same placeholders`, () => {
      const flat = flatten(catalog);
      expect(Object.keys(flat).sort()).toEqual(Object.keys(base).sort());
      for (const [key, value] of Object.entries(flat)) {
        expect(value.trim(), `${locale}.${key} is empty`).not.toBe("");
        expect(placeholders(value), `${locale}.${key} placeholders`).toEqual(placeholders(base[key]));
      }
    });
  }
});

describe("standard cancellation terms", () => {
  for (const [locale, t] of Object.entries(catalogs)) {
    it(`${locale}: 48 hours for day trips, 30/15/8-day steps for longer tours`, () => {
      for (const days of [null, 1]) {
        const day = standardCancellationTerms(t, days);
        expect(day).toHaveLength(4);
        expect(day[0]).toContain("48");
        expect(day.join(" ")).not.toContain("{");
      }
      const multi = standardCancellationTerms(t, 2);
      expect(multi).toHaveLength(4);
      expect(multi[0]).toContain("30");
      for (const n of ["29", "15", "25", "14", "8", "50", "7", "100"]) expect(multi[1]).toContain(n);
    });
  }
});

describe("locale negotiation", () => {
  it("prefers a valid cookie", () => {
    expect(negotiateLocale("de-DE,de;q=0.9", "ar")).toBe("ar");
  });
  it("ignores an invalid cookie", () => {
    expect(negotiateLocale("de-DE,de;q=0.9", "xx")).toBe("de");
  });
  it("honours q-values and primary subtags", () => {
    expect(negotiateLocale("nl-NL;q=1, it-IT;q=0.8, en;q=0.5")).toBe("it");
    expect(negotiateLocale("zh-CN,zh;q=0.9")).toBe("zh");
    expect(negotiateLocale("ru;q=0.2, es;q=0.7")).toBe("es");
  });
  it("falls back to English", () => {
    expect(negotiateLocale(null)).toBe("en");
    expect(negotiateLocale("nl-NL, sv")).toBe("en");
    expect(negotiateLocale("*")).toBe("en");
  });
  it("reads and switches locale prefixes", () => {
    expect(localeFromPathname("/ar/tours")).toBe("ar");
    expect(localeFromPathname("/dashboard")).toBeNull();
    expect(switchLocalePath("/en/tours/abc", "de")).toBe("/de/tours/abc");
    expect(switchLocalePath("/en", "ar")).toBe("/ar");
    expect(switchLocalePath("/", "it")).toBe("/it");
  });
  it("knows directions", () => {
    expect(localeDir("ar")).toBe("rtl");
    expect(locales.filter((l) => localeDir(l) === "rtl")).toEqual(["ar"]);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("EN")).toBe(false);
  });
});

describe("formatting", () => {
  it("interpolates and keeps unknown placeholders visible", () => {
    expect(interpolate("Page {page} of {total}", { page: 2, total: 9 })).toBe("Page 2 of 9");
    expect(interpolate("Hi {name}", {})).toBe("Hi {name}");
  });
  it("formats decimal strings without float rounding", () => {
    expect(formatMoney("1250.50", "USD", "en")).toBe("$1,250.50");
    // 0.1 + 0.2 style values stay exact because the string is formatted directly.
    expect(formatMoney("9007199254740993.10", "USD", "en")).toBe("$9,007,199,254,740,993.10");
    expect(formatMoney("100", "EGP", "ar")).toMatch(/١٠٠|100/);
  });
  it("rejects non-decimal input", () => {
    expect(() => formatMoney("12,50", "EUR", "de")).toThrow();
    expect(() => formatMoney("NaN", "EUR", "de")).toThrow();
  });
});
