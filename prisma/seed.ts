/**
 * Reference data seed (DATABASE_SCHEMA.md §12). Idempotent: safe to run on every deploy.
 * Run: `npm run db:seed` (uses DATABASE_URL). Contains no customer data and no invented prices.
 */
import { GUIDES_EN } from "./content/guides-en";
import { EXTRA_PAGES } from "./content/pages";
import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { localeInfo, locales, type Locale } from "../src/i18n/config";
import ar from "../src/i18n/messages/ar";
import de from "../src/i18n/messages/de";
import en, { type Messages } from "../src/i18n/messages/en";
import es from "../src/i18n/messages/es";
import it from "../src/i18n/messages/it";
import ru from "../src/i18n/messages/ru";
import zh from "../src/i18n/messages/zh";
import { richTextFromLines } from "../src/lib/content/rich-text";
import { importCatalog } from "./catalog/import";
import { SYSTEM_ROLES } from "../src/server/modules/rbac/permissions";
import contentAr from "./content/ar";
import contentDe from "./content/de";
import contentEn from "./content/en";
import contentEs from "./content/es";
import contentIt from "./content/it";
import contentRu from "./content/ru";
import type { SeedContent } from "./content/types";
import contentZh from "./content/zh";

const messages: Record<Locale, Messages> = { en, ar, ru, it, de, zh, es };
const content: Record<Locale, SeedContent> = {
  en: contentEn,
  ar: contentAr,
  ru: contentRu,
  it: contentIt,
  de: contentDe,
  zh: contentZh,
  es: contentEs,
};
const perLocale = <T>(pick: (c: SeedContent, m: Messages) => T) =>
  Object.fromEntries(locales.map((l) => [l, pick(content[l], messages[l])]));

/** Homepage sections in display order. "why_us" waits for the owner's own facts, so it is seeded disabled. */
function homepageSections() {
  return [
    {
      type: "hero",
      settings: {},
      translations: perLocale((_, m) => ({
        eyebrow: m.home.eyebrow,
        title: m.home.heroTitle,
        body: m.home.heroBody,
        primaryLabel: m.home.ctaExplore,
        primaryHref: "/tours",
        secondaryLabel: m.home.ctaDesign,
        secondaryHref: "/tailor-made-tours",
      })),
    },
    { type: "intro", settings: {}, translations: perLocale((c) => c.home.intro) },
    { type: "featured_tours", settings: { limit: 3 }, translations: perLocale((c) => c.home.featuredTours) },
    {
      type: "destinations",
      settings: { limit: 4, keys: ["cairo", "luxor", "aswan", "hurghada"] },
      translations: perLocale((c) => c.home.destinations),
    },
    {
      type: "travel_guide",
      settings: { limit: 4 },
      translations: perLocale((_, m) => ({ eyebrow: m.lux.home.guideEyebrow, title: m.lux.home.guideTitle, body: m.lux.home.guideBody, linkLabel: m.lux.home.guideLink })),
    },
    {
      type: "featured_excursions",
      settings: { limit: 3 },
      translations: perLocale((c) => c.home.featuredExcursions),
    },
    { type: "experiences", settings: {}, translations: perLocale((c) => c.home.experiences) },
    { type: "why_us", settings: {}, translations: {}, enabled: false },
    { type: "reviews", settings: {}, translations: perLocale((c) => c.home.reviews) },
    { type: "tailor_made_cta", settings: {}, translations: perLocale((c) => c.home.tailorMade) },
    { type: "journal", settings: {}, translations: perLocale((c) => c.home.journal) },
    { type: "newsletter", settings: {}, translations: perLocale(() => ({})) },
  ];
}

const PAGES = [
  { key: "about", template: "ABOUT" },
  { key: "how-to-pay", template: "STANDARD" },
  { key: "heritage", template: "THEME" },
  { key: "the-nile", template: "THEME" },
  { key: "deserts", template: "THEME" },
  { key: "red-sea", template: "THEME" },
] as const;

function client() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL is not set");
  const url = new URL(raw.replace(/^mysql:/, "mariadb:"));
  return new PrismaClient({
    adapter: new PrismaMariaDb({
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.slice(1),
      connectionLimit: 2,
      allowPublicKeyRetrieval: url.searchParams.get("allowPublicKeyRetrieval") === "true",
    }),
  });
}

type Names = Record<Locale, string>;

/** Destination names (proper nouns, written per language). Descriptive copy is written in Phase 3. */
const DESTINATIONS: Array<{ key: string; lat: string; lng: string; names: Names; slugs?: Partial<Names> }> = [
  {
    key: "cairo",
    lat: "30.044420",
    lng: "31.235712",
    names: {
      en: "Cairo",
      ar: "القاهرة",
      ru: "Каир",
      it: "Il Cairo",
      de: "Kairo",
      zh: "开罗",
      es: "El Cairo",
    },
    slugs: { it: "il-cairo", es: "el-cairo" },
  },
  {
    key: "luxor",
    lat: "25.687243",
    lng: "32.639637",
    names: { en: "Luxor", ar: "الأقصر", ru: "Луксор", it: "Luxor", de: "Luxor", zh: "卢克索", es: "Luxor" },
  },
  {
    key: "aswan",
    lat: "24.088938",
    lng: "32.899829",
    names: { en: "Aswan", ar: "أسوان", ru: "Асуан", it: "Assuan", de: "Assuan", zh: "阿斯旺", es: "Asuán" },
    slugs: { it: "assuan", de: "assuan", es: "asuan" },
  },
  {
    key: "alexandria",
    lat: "31.200092",
    lng: "29.918739",
    names: {
      en: "Alexandria",
      ar: "الإسكندرية",
      ru: "Александрия",
      it: "Alessandria",
      de: "Alexandria",
      zh: "亚历山大",
      es: "Alejandría",
    },
    slugs: { it: "alessandria", es: "alejandria" },
  },
  {
    key: "hurghada",
    lat: "27.257896",
    lng: "33.811607",
    names: {
      en: "Hurghada",
      ar: "الغردقة",
      ru: "Хургада",
      it: "Hurghada",
      de: "Hurghada",
      zh: "赫尔格达",
      es: "Hurghada",
    },
  },
  {
    key: "marsa-alam",
    lat: "25.065206",
    lng: "34.891473",
    names: {
      en: "Marsa Alam",
      ar: "مرسى علم",
      ru: "Марса-Алам",
      it: "Marsa Alam",
      de: "Marsa Alam",
      zh: "马萨阿拉姆",
      es: "Marsa Alam",
    },
  },
  {
    key: "sharm-el-sheikh",
    lat: "27.915817",
    lng: "34.329950",
    names: {
      en: "Sharm El Sheikh",
      ar: "شرم الشيخ",
      ru: "Шарм-эль-Шейх",
      it: "Sharm el-Sheikh",
      de: "Scharm El-Scheich",
      zh: "沙姆沙伊赫",
      es: "Sharm el-Sheij",
    },
    slugs: { de: "scharm-el-scheich", es: "sharm-el-sheij" },
  },
  {
    key: "el-gouna",
    lat: "27.394530",
    lng: "33.678360",
    names: {
      en: "El Gouna",
      ar: "الجونة",
      ru: "Эль-Гуна",
      it: "El Gouna",
      de: "El Gouna",
      zh: "埃尔古纳",
      es: "El Gouna",
    },
  },
];

/** Experience categories (original Egypt Nilevia wording, Q2). */
const CATEGORIES: Array<{ key: string; appliesTo: string[]; names: Names; slugs: Names }> = [
  {
    key: "sea-and-islands",
    appliesTo: ["EXCURSION", "TOUR"],
    names: {
      en: "Sea & Islands",
      ar: "البحر والجزر",
      ru: "Море и острова",
      it: "Mare e isole",
      de: "Meer & Inseln",
      zh: "海洋与海岛",
      es: "Mar e islas",
    },
    slugs: {
      en: "sea-and-islands",
      ar: "sea-and-islands",
      ru: "more-i-ostrova",
      it: "mare-e-isole",
      de: "meer-und-inseln",
      zh: "haiyang-yu-haidao",
      es: "mar-e-islas",
    },
  },
  {
    key: "desert-adventures",
    appliesTo: ["EXCURSION", "TOUR"],
    names: {
      en: "Desert Adventures",
      ar: "مغامرات الصحراء",
      ru: "Приключения в пустыне",
      it: "Avventure nel deserto",
      de: "Wüstenabenteuer",
      zh: "沙漠探险",
      es: "Aventuras en el desierto",
    },
    slugs: {
      en: "desert-adventures",
      ar: "desert-adventures",
      ru: "priklyucheniya-v-pustyne",
      it: "avventure-nel-deserto",
      de: "wuestenabenteuer",
      zh: "shamo-tanxian",
      es: "aventuras-en-el-desierto",
    },
  },
  {
    key: "culture-and-heritage",
    appliesTo: ["EXCURSION", "TOUR"],
    names: {
      en: "Culture & Heritage",
      ar: "الثقافة والتراث",
      ru: "Культура и наследие",
      it: "Cultura e patrimonio",
      de: "Kultur & Erbe",
      zh: "文化与遗产",
      es: "Cultura y patrimonio",
    },
    slugs: {
      en: "culture-and-heritage",
      ar: "culture-and-heritage",
      ru: "kultura-i-nasledie",
      it: "cultura-e-patrimonio",
      de: "kultur-und-erbe",
      zh: "wenhua-yu-yichan",
      es: "cultura-y-patrimonio",
    },
  },
  {
    key: "relaxed-escapes",
    appliesTo: ["EXCURSION", "TOUR"],
    names: {
      en: "Relaxed Escapes",
      ar: "رحلات للاسترخاء",
      ru: "Спокойный отдых",
      it: "Fughe rilassanti",
      de: "Entspannte Auszeiten",
      zh: "悠闲时光",
      es: "Escapadas relajadas",
    },
    slugs: {
      en: "relaxed-escapes",
      ar: "relaxed-escapes",
      ru: "spokoynyy-otdykh",
      it: "fughe-rilassanti",
      de: "entspannte-auszeiten",
      zh: "youxian-shiguang",
      es: "escapadas-relajadas",
    },
  },
];

const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9؀-ۿЀ-ӿ一-鿿]+/g, "-")
    .replace(/^-|-$/g, "");

/** Header and footer menus mirror the Phase 1 typed config; Phase 3 renders from these rows. */
function menus() {
  const label = (pick: (m: Messages) => string) =>
    Object.fromEntries(locales.map((l) => [l, { label: pick(messages[l]) }]));
  return {
    header: [
      ["/", label((m) => m.nav.home)],
      ["/tours", label((m) => m.nav.tours)],
      ["/excursions", label((m) => m.nav.excursions)],
      ["/destinations", label((m) => m.nav.destinations)],
      ["/tailor-made-tours", label((m) => m.nav.tailorMade)],
      ["/travel-guide", label((m) => m.nav.travelGuide)],
      ["/about", label((m) => m.nav.about)],
      ["/contact", label((m) => m.nav.contact)],
    ],
    footer_explore: [
      ["/tours", label((m) => m.nav.tours)],
      ["/excursions", label((m) => m.nav.excursions)],
      ["/destinations", label((m) => m.nav.destinations)],
      ["/tailor-made-tours", label((m) => m.nav.tailorMade)],
      ["/travel-guide", label((m) => m.nav.travelGuide)],
    ],
    footer_company: [
      ["/about", label((m) => m.footer.ourStory)],
      ["/contact", label((m) => m.footer.contact)],
      ["/heritage", label((m) => m.footer.heritage)],
      ["/the-nile", label((m) => m.footer.nile)],
      ["/deserts", label((m) => m.footer.deserts)],
      ["/red-sea", label((m) => m.footer.redSea)],
    ],
    footer_support: [
      ["/how-to-pay", label((m) => m.footer.howToPay)],
      ["/track-booking", label((m) => m.footer.trackBooking)],
      ["/saved", label((m) => m.footer.saved)],
      ["/leave-a-review", label((m) => m.footer.leaveReview)],
      ["/search", label((m) => m.footer.findExperience)],
      ["/faq", label((m) => m.footer.faq)],
    ],
    footer_legal: [
      ["/legal/privacy-policy", label((m) => m.footer.privacy)],
      ["/legal/terms-of-service", label((m) => m.footer.terms)],
      ["/legal/cookie-policy", label((m) => m.footer.cookies)],
      ["/legal/disclaimer", label((m) => m.footer.disclaimer)],
      ["/legal/refunds-and-cancellation", label((m) => m.footer.refunds)],
    ],
  } as const;
}

const ARTICLE_CATEGORIES = [
  { key: "heritage", pick: (m: Messages) => m.footer.heritage },
  { key: "the-nile", pick: (m: Messages) => m.footer.nile },
  { key: "deserts", pick: (m: Messages) => m.footer.deserts },
  { key: "red-sea", pick: (m: Messages) => m.footer.redSea },
];

async function main() {
  const db = client();
  try {
    for (const [i, code] of locales.entries()) {
      const info = localeInfo[code];
      await db.locale.upsert({
        where: { code },
        create: { code, name: info.englishName, nativeName: info.nativeName, dir: info.dir, sortOrder: i },
        update: { name: info.englishName, nativeName: info.nativeName, dir: info.dir, sortOrder: i },
      });
    }
    // Q3: all prices and payments are in US dollars.
    await db.currency.upsert({
      where: { code: "USD" },
      create: { code: "USD", symbol: "$", decimals: 2, enabled: true },
      update: { enabled: true },
    });

    // System roles: created once; later permission edits made in the dashboard are kept (except Super Administrator).
    for (const role of SYSTEM_ROLES) {
      const existing = await db.role.findUnique({ where: { key: role.key } });
      const saved = await db.role.upsert({
        where: { key: role.key },
        create: { key: role.key, name: role.name, description: role.description, isSystem: true },
        update: { name: role.name, description: role.description, isSystem: true },
      });
      if (!existing || role.key === "super_admin") {
        await db.rolePermission.deleteMany({ where: { roleId: saved.id } });
        await db.rolePermission.createMany({
          data: role.permissions.map((permission) => ({ roleId: saved.id, permission })),
        });
      }
    }

    for (const [i, d] of DESTINATIONS.entries()) {
      const dest = await db.destination.upsert({
        where: { key: d.key },
        create: { key: d.key, latitude: d.lat, longitude: d.lng, sortOrder: i, status: "DRAFT" },
        update: { latitude: d.lat, longitude: d.lng },
      });
      let wroteCopy = false;
      for (const locale of locales) {
        const name = d.names[locale];
        const slug = d.slugs?.[locale] ?? (["ar", "ru", "zh"].includes(locale) ? d.key : slugify(name));
        const copy = content[locale].destinations[d.key as keyof SeedContent["destinations"]];
        const existing = await db.destinationTranslation.findUnique({
          where: { destinationId_locale: { destinationId: dest.id, locale } },
          select: { intro: true },
        });
        // Descriptive copy is written once; later dashboard edits are never overwritten.
        const text = existing?.intro
          ? {}
          : { intro: copy.intro, bestTimeToVisit: copy.bestTime, body: richTextFromLines(copy.body) };
        if (!existing?.intro) wroteCopy = true;
        await db.destinationTranslation.upsert({
          where: { destinationId_locale: { destinationId: dest.id, locale } },
          create: { destinationId: dest.id, locale, name, slug, status: "PUBLISHED", ...text },
          update: { name, ...text },
        });
      }
      // Published once, in the run that first writes its copy; if staff later unpublish it, it stays unpublished.
      if (wroteCopy && dest.status === "DRAFT") {
        await db.destination.update({ where: { id: dest.id }, data: { status: "PUBLISHED" } });
      }
    }

    for (const [i, c] of CATEGORIES.entries()) {
      const cat = await db.category.upsert({
        where: { key: c.key },
        create: { key: c.key, appliesTo: c.appliesTo, sortOrder: i },
        update: { appliesTo: c.appliesTo, sortOrder: i },
      });
      for (const locale of locales) {
        await db.categoryTranslation.upsert({
          where: { categoryId_locale: { categoryId: cat.id, locale } },
          create: {
            categoryId: cat.id,
            locale,
            name: c.names[locale],
            slug: c.slugs[locale],
            status: "PUBLISHED",
          },
          update: { name: c.names[locale] },
        });
      }
    }

    for (const [i, a] of ARTICLE_CATEGORIES.entries()) {
      const existing = await db.articleCategory.findUnique({ where: { key: a.key } });
      const current = (existing?.translations ?? {}) as Record<string, Record<string, string>>;
      // Names follow the UI catalog; descriptions are only filled in when missing (staff edits are kept).
      const translations = Object.fromEntries(
        locales.map((l) => [
          l,
          {
            ...current[l],
            name: a.pick(messages[l]),
            description:
              current[l]?.description ??
              content[l].articleCategories[a.key as keyof SeedContent["articleCategories"]],
            status: "PUBLISHED",
          },
        ]),
      );
      await db.articleCategory.upsert({
        where: { key: a.key },
        create: { key: a.key, sortOrder: i, translations },
        update: { translations },
      });
    }

    for (const [key, items] of Object.entries(menus())) {
      const menu = await db.navigationMenu.upsert({ where: { key }, create: { key }, update: {} });
      // Menus are only seeded when empty, so staff edits are never overwritten.
      if ((await db.navigationItem.count({ where: { menuId: menu.id } })) === 0) {
        await db.navigationItem.createMany({
          data: items.map(([target, translations], sortOrder) => ({
            menuId: menu.id,
            sortOrder,
            linkType: "route",
            target,
            translations,
          })),
        });
      }
    }

    if ((await db.homepageSection.count()) === 0) {
      await db.homepageSection.createMany({
        data: homepageSections().map((section, sortOrder) => ({
          type: section.type,
          sortOrder,
          enabled: section.enabled ?? true,
          settings: section.settings,
          translations: section.translations,
        })),
      });
    }

    for (const p of PAGES) {
      const existing = await db.page.findUnique({ where: { key: p.key }, select: { id: true } });
      if (existing) {
        // D-065: the longer English texts replace the first seeded ones, but only where nobody has
        // edited the page's texts in the dashboard yet.
        const edited = await db.auditLog.count({ where: { entityType: "Page", entityId: existing.id, action: "page.translation" } });
        if (!edited) {
          const copy = content.en.pages[p.key];
          await db.pageTranslation.updateMany({
            where: { pageId: existing.id, locale: "en" },
            data: { body: richTextFromLines(copy.body), seoDescription: copy.description },
          });
        }
        continue; // created once, then edited in the dashboard
      }
      await db.page.create({
        data: {
          key: p.key,
          template: p.template,
          status: "PUBLISHED",
          translations: {
            create: locales.map((locale) => {
              const copy = content[locale].pages[p.key];
              return {
                locale,
                title: copy.title,
                slug: p.key,
                body: richTextFromLines(copy.body),
                seoDescription: copy.description,
                status: "PUBLISHED" as const,
              };
            }),
          },
        },
      });
    }

    // D-067: the Facts page and the legal pages. Created once in every language; a page that exists
    // only gets the missing languages, or the text where its body is still empty. Edited text is kept.
    for (const key of Object.keys(EXTRA_PAGES.en) as (keyof typeof EXTRA_PAGES.en)[]) {
      const legal = key.startsWith("legal-");
      const slug = legal ? key.slice("legal-".length) : key;
      const page =
        (await db.page.findUnique({ where: { key }, include: { translations: true } })) ??
        (await db.page.create({
          data: { key, template: legal ? "LEGAL" : "STANDARD", status: "PUBLISHED" },
          include: { translations: true },
        }));
      for (const locale of locales) {
        const copy = EXTRA_PAGES[locale][key];
        const data = { title: copy.title, body: richTextFromLines(copy.body), seoDescription: copy.description };
        const t = page.translations.find((x) => x.locale === locale);
        if (!t) {
          await db.pageTranslation.create({ data: { ...data, pageId: page.id, locale, slug, status: "PUBLISHED" } });
        } else if (!((t.body as { content?: unknown[] } | null)?.content?.length)) {
          await db.pageTranslation.update({ where: { id: t.id }, data: { ...data, status: "PUBLISHED" } });
        }
      }
    }

    // D-065: an English starter guide for every destination that has no guide yet.
    for (const [key, g] of Object.entries(GUIDES_EN)) {
      const d = await db.destination.findFirst({
        where: { key, deletedAt: null },
        include: { travelGuide: { select: { id: true } }, translations: { where: { locale: "en" } } },
      });
      if (!d || d.travelGuide) continue;
      const name = d.translations[0]?.name ?? key;
      const base = d.translations[0]?.slug ?? key;
      const slug = (await db.travelGuideTranslation.findFirst({ where: { locale: "en", slug: base } })) ? `${base}-guide` : base;
      const items = (list: [string, string][]) => list.map(([title, text]) => ({ title, text, assetId: "" }));
      const sec = (id: string, type: string, body = "", list: [string, string][] = []) => ({
        id, type, heading: "", body, items: items(list), videoUrl: "", visible: true,
      });
      await db.travelGuide.create({
        data: {
          destinationId: d.id,
          status: "PUBLISHED",
          relatedProductIds: [],
          relatedDestinationIds: [],
          ...(d.heroAssetId ? { media: { create: { assetId: d.heroAssetId, isCover: true, translations: {} } } } : {}),
          translations: {
            create: {
              locale: "en",
              title: name,
              slug,
              excerpt: g.excerpt,
              intro: g.intro,
              seoDescription: g.excerpt,
              status: "PUBLISHED",
              publishedAt: new Date(),
              sections: [
                sec("s1", "about", g.about),
                sec("s2", "history", g.history),
                sec("s3", "attractions", "", g.attractions),
                sec("s4", "things_to_do", "", g.thingsToDo),
                sec("s5", "best_time", g.bestTime),
                sec("s6", "food", "", g.food),
                sec("s7", "tips", "", g.tips),
                sec("s8", "stay", g.stay),
                sec("s9", "gallery"),
              ],
            },
          },
        },
      });
    }

    // Payment methods exist but stay disabled until configured in Phase 9 (Q12). All accept USD only (Q3).
    const methods = ["PAYPAL", "BANK_TRANSFER", "INSTAPAY", "VODAFONE_CASH", "CASH_ON_SITE"] as const;
    for (const [i, code] of methods.entries()) {
      await db.paymentMethod.upsert({
        where: { code },
        create: {
          code,
          enabled: false,
          sortOrder: i,
          acceptedCurrencies: ["USD"],
          config: {},
          translations: {},
        },
        update: {},
      });
    }

    const settings: Record<string, unknown> = {
      "booking.timezone": "Africa/Cairo",
      "booking.currency": "USD",
      "site.domain": "egyptnilevia.com",
    };
    for (const [key, value] of Object.entries(settings)) {
      await db.companySetting.upsert({ where: { key }, create: { key, value: value as object }, update: {} });
    }

    const counts = {
      locales: await db.locale.count(),
      roles: await db.role.count(),
      destinations: await db.destination.count(),
      categories: await db.category.count(),
      menus: await db.navigationMenu.count(),
      homepageSections: await db.homepageSection.count(),
      pages: await db.page.count(),
      paymentMethods: await db.paymentMethod.count(),
    };
    console.log("Starter catalogue products added:", await importCatalog(db));
    console.log("Seed complete:", counts);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
