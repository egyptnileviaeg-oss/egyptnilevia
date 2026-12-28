import { execSync } from "node:child_process";
import { beforeEach, describe, expect, it } from "vitest";
// The demo seed is written in the first seven languages; fr, pt and tr content comes from SQL imports.
import { locales } from "../../prisma/seed-locales";
import { db } from "@/server/db";
import { addEnquiryNote, getEnquiry, listEnquiries, setEnquiryStatus } from "@/server/modules/enquiries";
import {
  confirmNewsletter,
  submitContact,
  submitOpenReview,
  submitTailorMade,
  subscribeNewsletter,
  trackBooking,
  unsubscribeNewsletter,
} from "@/server/modules/public/forms";
import {
  following,
  readArticleCards,
  readDestination,
  readDestinations,
  readHomepageSections,
  readLatestReviews,
  readMenus,
  readPage,
  readProduct,
  readProductCards,
} from "@/server/modules/public/queries";
import { applyCatalogueFilters } from "@/server/modules/public/catalogue";
import { BLOG_PAGE_SIZE } from "@/server/modules/public/constants";
import { detailExists, listPageExists, matchListPage, movedTo } from "@/server/modules/public/exists";
import { AuthorizationError } from "@/server/modules/rbac/authorize";
import { listReviewsForStaff, moderateReview } from "@/server/modules/admin/reviews";
import { makeProduct } from "../support/booking-fixtures";
import { lastEmailTo, linkIn, makeStaff, resetDatabaseRows, uniqueEmail } from "../support/auth-helpers";

let ip = 0;
/** Each test case gets its own client address, so rate limits only apply where a test wants them. */
const headers = () =>
  new Headers({ "x-forwarded-for": `198.51.100.${(ip = (ip % 250) + 1)}`, "user-agent": "vitest" });

const contact = (over: Record<string, unknown> = {}) => ({
  name: "Maria Rossi",
  email: uniqueEmail("visitor"),
  message: "We would like to visit Luxor in March with our two children.",
  consent: true,
  ...over,
});

describe("seeded public content", () => {
  it("publishes the eight destinations with copy in every language", async () => {
    for (const locale of locales) {
      const list = await readDestinations(locale);
      expect(list).toHaveLength(8);
      expect(list.every((d) => d.intro && d.intro.length > 20)).toBe(true);
    }
    const cairo = await readDestination("it", "il-cairo");
    expect(cairo?.name).toBe("Il Cairo");
    expect(cairo?.bestTimeToVisit).toBeTruthy();
    expect(cairo?.slugs.en).toBe("cairo");
  });

  it("creates the homepage, about, theme and how-to-pay pages in every language", async () => {
    for (const locale of locales) {
      const sections = await readHomepageSections(locale);
      expect(sections.map((s) => s.type)).toContain("hero");
      expect(sections.map((s) => s.type)).not.toContain("why_us"); // waits for the owner's own facts
      for (const key of ["about", "how-to-pay", "heritage", "the-nile", "deserts", "red-sea"]) {
        expect((await readPage(locale, key))?.title, `${key} in ${locale}`).toBeTruthy();
      }
    }
  });

  it("is idempotent and never overwrites staff edits", async () => {
    const t = await db.destinationTranslation.findFirstOrThrow({
      where: { locale: "en", destination: { key: "aswan" } },
    });
    await db.destinationTranslation.update({ where: { id: t.id }, data: { intro: "Edited by staff." } });
    await db.destination.update({ where: { key: "alexandria" }, data: { status: "DRAFT" } });
    const before = { sections: await db.homepageSection.count(), pages: await db.page.count() };
    execSync("npx tsx prisma/seed.ts", { stdio: "pipe", env: process.env });
    expect((await db.destinationTranslation.findUniqueOrThrow({ where: { id: t.id } })).intro).toBe(
      "Edited by staff.",
    );
    expect((await db.destination.findUniqueOrThrow({ where: { key: "alexandria" } })).status).toBe("DRAFT");
    expect({ sections: await db.homepageSection.count(), pages: await db.page.count() }).toEqual(before);
    await db.destination.update({ where: { key: "alexandria" }, data: { status: "PUBLISHED" } });
  }, 120_000);
});

describe("visibility rules", () => {
  it("hides a destination only in the language whose translation is not published", async () => {
    const t = await db.destinationTranslation.findFirstOrThrow({
      where: { locale: "de", destination: { key: "luxor" } },
    });
    await db.destinationTranslation.update({ where: { id: t.id }, data: { status: "DRAFT" } });
    try {
      expect((await readDestinations("de")).map((d) => d.key)).not.toContain("luxor");
      expect((await readDestinations("en")).map((d) => d.key)).toContain("luxor");
      expect(await readDestination("de", t.slug)).toBeNull();
    } finally {
      await db.destinationTranslation.update({ where: { id: t.id }, data: { status: "PUBLISHED" } });
    }
  });

  it("shows a product only when published and translated, with its current from-price", async () => {
    const cairo = await db.destination.findUniqueOrThrow({ where: { key: "cairo" } });
    const code = `EXC-T-${Date.now().toString(36)}`;
    const product = await db.product.create({
      data: {
        code,
        type: "EXCURSION",
        primaryDestinationId: cairo.id,
        durationMinutes: 240,
        status: "PUBLISHED",
        translations: {
          create: [
            {
              locale: "en",
              title: "Test pyramids morning",
              slug: `test-${code.toLowerCase()}`,
              status: "PUBLISHED",
            },
          ],
        },
        priceTiers: {
          create: [
            { amount: "75.00", paxType: "ADULT" },
            { amount: "35.00", paxType: "CHILD" },
          ],
        },
      },
    });
    try {
      const en = (await readProductCards("en")).find((p) => p.id === product.id);
      expect(en?.fromPrice).toBe("75");
      expect((await readProductCards("fr" as never)).find((p) => p.id === product.id)).toBeUndefined();
      expect((await readProductCards("ar")).find((p) => p.id === product.id)).toBeUndefined();
      await db.product.update({ where: { id: product.id }, data: { status: "DRAFT" } });
      expect((await readProductCards("en")).find((p) => p.id === product.id)).toBeUndefined();
    } finally {
      await db.product.delete({ where: { id: product.id } });
    }
  });

  it("marks legal pages unreviewed until their legal review is recorded", async () => {
    await db.page.create({
      data: {
        key: "legal-test-notice",
        template: "LEGAL",
        status: "PUBLISHED",
        translations: {
          create: [
            {
              locale: "en",
              title: "Disclaimer",
              slug: "test-notice",
              body: { type: "doc", content: [] },
              status: "PUBLISHED",
            },
          ],
        },
      },
    });
    try {
      expect((await readPage("en", "legal-test-notice"))?.reviewed).toBe(false);
      await db.pageTranslation.updateMany({
        where: { page: { key: "legal-test-notice" } },
        data: { legalReviewedAt: new Date() },
      });
      const page = await readPage("en", "legal-test-notice");
      expect(page?.title).toBe("Disclaimer");
      expect(page?.reviewed).toBe(true);
    } finally {
      await db.page.delete({ where: { key: "legal-test-notice" } });
    }
  });
});

describe("open reviews (D-081)", () => {
  beforeEach(resetDatabaseRows);
  const review = (productCode: string, over: Record<string, unknown> = {}) => ({
    name: "Maria Rossi",
    email: uniqueEmail("reviewer"),
    productCode,
    rating: "4",
    message: "Friendly guide, clean boat and plenty of time in the water.",
    consent: true,
    ...over,
  });

  it("accepts a review without a booking and publishes it only after approval", async () => {
    const p = await makeProduct();
    const input = review(p.code);
    expect(await submitOpenReview(input, { locale: "en", headers: headers() })).toEqual({ ok: true });
    const saved = await db.review.findFirstOrThrow({ where: { email: input.email } });
    expect(saved).toMatchObject({ status: "PENDING", bookingId: null, productId: p.id, rating: 4 });
    expect((await readLatestReviews("en")).map((r) => r.id)).not.toContain(saved.id);

    const staff = await makeStaff(["tour_manager"]);
    const row = (await listReviewsForStaff(staff.actor)).rows.find((r) => r.id === saved.id);
    expect(row).toMatchObject({ email: input.email, reference: null, bookingId: null });
    await moderateReview(staff.actor, saved.id, { status: "APPROVED" });
    const shown = (await readLatestReviews("en")).find((r) => r.id === saved.id);
    expect(shown).toMatchObject({ displayName: "Maria Rossi", rating: 4 });
    expect(JSON.stringify(shown)).not.toContain(input.email);
  });

  it("refuses incomplete reviews, unknown trips, bots and floods", async () => {
    const p = await makeProduct();
    const send = (over: Record<string, unknown>, h = headers(), honeypot?: string) =>
      submitOpenReview(review(p.code, over), { locale: "en", headers: h, honeypot });
    expect(await send({ rating: undefined })).toMatchObject({ ok: false, fields: { rating: expect.any(String) } });
    expect(await send({ rating: "6" })).toMatchObject({ ok: false });
    expect(await send({ message: "Nice" })).toMatchObject({ fields: { message: "too_small" } });
    expect(await send({ consent: false })).toMatchObject({ ok: false });
    expect(await send({ productCode: "NO-SUCH-TRIP" })).toMatchObject({ fields: { productCode: "custom" } });
    expect(await send({}, headers(), "http://spam.test")).toEqual({ ok: true });
    expect(await db.review.count({ where: { productId: p.id } })).toBe(0);
    const h = headers();
    for (let i = 0; i < 5; i++) expect(await send({}, h)).toEqual({ ok: true });
    expect(await send({}, h)).toEqual({ ok: false, error: "tooManyRequests" });
  });
});

describe("enquiry forms", () => {
  beforeEach(resetDatabaseRows);

  it("stores a contact enquiry and emails an acknowledgement in the visitor's language", async () => {
    const input = contact();
    expect(
      await submitContact(input, { locale: "es", headers: headers(), sourcePage: "/es/contact" }),
    ).toEqual({ ok: true });
    const row = await db.enquiry.findFirstOrThrow({ where: { email: input.email } });
    expect(row).toMatchObject({ type: "CONTACT", status: "NEW", locale: "es", sourcePage: "/es/contact" });
    expect(lastEmailTo(input.email).subject).toBe("Hemos recibido tu consulta");
  });

  it("notifies staff when a notification address is configured", async () => {
    await db.companySetting.upsert({
      where: { key: "notifications.enquiryEmail" },
      create: { key: "notifications.enquiryEmail", value: "team@example.test" },
      update: { value: "team@example.test" },
    });
    try {
      await submitContact(contact(), { locale: "en", headers: headers() });
      const notice = lastEmailTo("team@example.test");
      expect(notice.text).toContain("/dashboard/enquiries/");
      expect(notice.text).not.toContain("two children"); // no message text in email
    } finally {
      await db.companySetting.delete({ where: { key: "notifications.enquiryEmail" } });
    }
  });

  it("rejects invalid input field by field and ignores bots", async () => {
    const bad = await submitContact(contact({ email: "nope", message: "short", consent: false }), {
      locale: "en",
      headers: headers(),
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(Object.keys(bad.fields ?? {}).sort()).toEqual(["consent", "email", "message"]);
    const bot = contact();
    expect(await submitContact(bot, { locale: "en", headers: headers(), honeypot: "http://spam" })).toEqual({
      ok: true,
    });
    expect(await db.enquiry.count({ where: { email: bot.email } })).toBe(0);
  });

  it("rate limits repeated enquiries from one address", async () => {
    const h = headers();
    const results = [];
    for (let i = 0; i < 6; i++) results.push(await submitContact(contact(), { locale: "en", headers: h }));
    expect(results.slice(0, 5).every((r) => r.ok)).toBe(true);
    expect(results[5]).toEqual({ ok: false, error: "tooManyRequests" });
  });

  it("keeps only known destinations and interests in a tailor-made request", async () => {
    const e = uniqueEmail("tm");
    const result = await submitTailorMade(
      {
        name: "Ken Ito",
        email: e,
        country: "JP",
        destinations: ["luxor", "aswan", "<script>"],
        interests: ["sea-and-islands", "made-up"],
        adults: 2,
        budget: "2000-3500",
        consent: true,
      },
      { locale: "zh", headers: headers() },
    );
    expect(result).toEqual({ ok: true });
    const row = await db.enquiry.findFirstOrThrow({ where: { email: e } });
    expect(row.type).toBe("TAILOR_MADE");
    expect(row.data).toMatchObject({
      destinations: ["luxor", "aswan"],
      interests: ["sea-and-islands"],
      adults: 2,
    });
  });

  it("rejects an arrival date in the past", async () => {
    const r = await submitTailorMade(
      {
        name: "Ken Ito",
        email: uniqueEmail(),
        country: "JP",
        adults: 2,
        arrivalDate: "2020-01-01",
        consent: true,
      },
      { locale: "en", headers: headers() },
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.fields).toHaveProperty("arrivalDate");
  });
});

describe("newsletter double opt-in", () => {
  beforeEach(resetDatabaseRows);

  it("subscribes only after confirmation, then unsubscribes with the same link token", async () => {
    const e = uniqueEmail("news");
    expect(await subscribeNewsletter({ email: e, consent: true }, "de", headers())).toEqual({ ok: true });
    expect((await db.newsletterSubscriber.findUniqueOrThrow({ where: { email: e } })).status).toBe("pending");
    const mail = lastEmailTo(e);
    expect(mail.subject).toBe("Bitte bestätigen Sie Ihr Abonnement");
    const token = new URL(linkIn(mail.text, /newsletter\/confirm/)).searchParams.get("token")!;
    expect(await confirmNewsletter(token)).toBe(true);
    expect((await db.newsletterSubscriber.findUniqueOrThrow({ where: { email: e } })).status).toBe(
      "subscribed",
    );

    // Subscribing again answers the same and sends nothing.
    const sent = (await import("@/server/modules/email/mailer")).memoryOutbox.length;
    expect(await subscribeNewsletter({ email: e, consent: true }, "de", headers())).toEqual({ ok: true });
    expect((await import("@/server/modules/email/mailer")).memoryOutbox.length).toBe(sent);

    expect(await unsubscribeNewsletter(token)).toBe(true);
    expect((await db.newsletterSubscriber.findUniqueOrThrow({ where: { email: e } })).status).toBe(
      "unsubscribed",
    );
    expect(await confirmNewsletter(token)).toBe(false);
  });

  it("rejects unknown tokens and missing consent", async () => {
    expect(await confirmNewsletter("x".repeat(43))).toBe(false);
    expect(await unsubscribeNewsletter("bad")).toBe(false);
    const r = await subscribeNewsletter({ email: uniqueEmail(), consent: false }, "en", headers());
    expect(r.ok).toBe(false);
  });
});

describe("booking lookup", () => {
  beforeEach(resetDatabaseRows);

  it("finds a booking only with the matching email, and answers the same otherwise", async () => {
    const cairo = await db.destination.findUniqueOrThrow({ where: { key: "cairo" } });
    const product = await db.product.create({
      data: { code: `EXC-B-${Date.now().toString(36)}`, type: "EXCURSION", primaryDestinationId: cairo.id },
    });
    const reference = `NLV-${Date.now().toString(36).toUpperCase().slice(-4)}-TEST`;
    await db.booking.create({
      data: {
        reference,
        contactName: "Ana Ruiz",
        contactEmail: "ana.ruiz@example.test",
        productId: product.id,
        travelDate: new Date("2027-02-14"),
        productSnapshot: { title: "Pyramids morning" },
        subtotal: "150.00",
        total: "150.00",
        locale: "es",
      },
    });
    try {
      const found = await trackBooking(
        { reference: reference.toLowerCase(), email: "ANA.RUIZ@example.test" },
        headers(),
      );
      expect(found).toMatchObject({
        ok: true,
        booking: { reference, title: "Pyramids morning", total: "150", travelDate: "2027-02-14" },
      });
      expect(await trackBooking({ reference, email: "someone@example.test" }, headers())).toEqual({
        ok: true,
        booking: null,
      });
      expect(
        await trackBooking({ reference: "NLV-NONE-0000", email: "ana.ruiz@example.test" }, headers()),
      ).toEqual({ ok: true, booking: null });
    } finally {
      await db.booking.deleteMany({ where: { reference } });
      await db.product.delete({ where: { id: product.id } });
    }
  });

  it("rate limits lookups per address", async () => {
    const h = headers();
    let last;
    for (let i = 0; i < 11; i++)
      last = await trackBooking({ reference: "NLV-AAAA-BBBB", email: "x@example.test" }, h);
    expect(last).toEqual({ ok: false, error: "tooManyRequests" });
  });
});

describe("dashboard enquiries inbox", () => {
  beforeEach(resetDatabaseRows);

  it("requires enquiry permissions and records status changes and notes in the audit log", async () => {
    const input = contact();
    await submitContact(input, { locale: "en", headers: headers() });
    const enquiry = await db.enquiry.findFirstOrThrow({ where: { email: input.email } });

    const { actor: finance } = await makeStaff(["accountant"]);
    await expect(listEnquiries(finance)).rejects.toBeInstanceOf(AuthorizationError);

    const { actor } = await makeStaff(["customer_support"]);
    const list = await listEnquiries(actor, { status: "NEW" });
    expect(list.rows.map((r) => r.id)).toContain(enquiry.id);

    const opened = await getEnquiry(actor, enquiry.id);
    expect(opened?.status).toBe("OPEN"); // opening marks it as seen

    await setEnquiryStatus(actor, enquiry.id, "REPLIED");
    await addEnquiryNote(actor, enquiry.id, "Called back, sending a Luxor proposal.");
    await expect(setEnquiryStatus(actor, enquiry.id, "DELETED")).rejects.toThrow();
    await expect(addEnquiryNote(actor, enquiry.id, "   ")).rejects.toThrow();

    const after = await getEnquiry(actor, enquiry.id);
    expect(after?.status).toBe("REPLIED");
    expect(after?.notes.map((n) => n.body)).toEqual(["Called back, sending a Luxor proposal."]);
    const audit = await db.auditLog.findMany({
      where: { entityType: "Enquiry", entityId: enquiry.id },
      orderBy: { at: "asc" },
    });
    expect(audit.map((a) => a.action)).toEqual(["enquiry.set_status", "enquiry.add_note"]);
  });
});

describe("list page numbers (D-079)", () => {
  const match = (path: string) => {
    const url = new URL(path, "http://localhost");
    return matchListPage(url.pathname.split("/").filter(Boolean).slice(1), url.searchParams);
  };

  it("checks only later pages of unfiltered lists", () => {
    expect(match("/en/tours?page=2")).toEqual({ section: "tours", page: 2 });
    expect(match("/en/blog?page=99&utm_source=x")).toEqual({ section: "blog", page: 99 });
    for (const p of ["/en/tours", "/en/tours?page=1", "/en/tours?page=abc", "/en/tours?page=99&sort=newest", "/en/excursions?page=9&destination=cairo", "/en/tours/x?page=2", "/en/faq?page=2"])
      expect(match(p), p).toBeNull();
  });

  it("agrees with the pages each list really has", async () => {
    for (const locale of locales) {
      const cards = await readProductCards(locale);
      const pages = {
        tours: applyCatalogueFilters(cards, { type: "TOUR" }).pages,
        excursions: applyCatalogueFilters(cards, { type: "EXCURSION" }).pages,
        "nile-cruises": applyCatalogueFilters(cards, { type: "TOUR", category: "nile-cruises" }).pages,
        blog: Math.max(1, Math.ceil((await readArticleCards(locale)).length / BLOG_PAGE_SIZE)),
      };
      for (const [section, last] of Object.entries(pages) as [keyof typeof pages, number][]) {
        if (last > 1) expect(await listPageExists(locale, { section, page: last }), `${locale} ${section}`).toBe(true);
        expect(await listPageExists(locale, { section, page: last + 1 }), `${locale} ${section}`).toBe(false);
      }
    }
  });
});

describe("Search Console indexing fixes (D-080)", () => {
  it("gives every language the same footer links, also where the menu has no label yet", async () => {
    const hrefs = async (locale: "en" | "fr" | "pt" | "tr") =>
      Object.fromEntries(Object.entries(await readMenus(locale)).map(([k, v]) => [k, v.map((x) => x.href.replace(`/${locale}`, ""))]));
    const en = await hrefs("en");
    expect(en.footer_legal.length).toBeGreaterThan(3);
    // The seed writes these pages in the first seven languages only; an unwritten page is not linked.
    const pages = ["/about", "/heritage", "/the-nile", "/deserts", "/red-sea"];
    const without = Object.fromEntries(Object.entries(en).map(([k, v]) => [k, v.filter((x) => !pages.includes(x))]));
    for (const locale of ["fr", "pt", "tr"] as const) expect(await hrefs(locale), locale).toEqual(without);
    const page = await db.page.findUniqueOrThrow({ where: { key: "heritage" } });
    const tr = await db.pageTranslation.create({ data: { pageId: page.id, locale: "fr", title: "Patrimoine", slug: "patrimoine-080", body: [], status: "PUBLISHED" } });
    try {
      expect((await readMenus("fr")).footer_company.map((x) => x.href)).toContain("/fr/heritage");
    } finally {
      await db.pageTranslation.delete({ where: { id: tr.id } });
    }
    const legal = (await readMenus("fr")).footer_legal.map((x) => x.label);
    expect(legal).toContain("Politique de confidentialité");
  });

  it("keeps a menu item hidden while its label is a draft", async () => {
    const item = await db.navigationItem.findFirstOrThrow({ where: { target: "/faq" } });
    const before = item.translations as Record<string, object>;
    await db.navigationItem.update({ where: { id: item.id }, data: { translations: { ...before, fr: { label: "FAQ", status: "DRAFT" } } } });
    try {
      expect((await readMenus("fr")).footer_support.map((x) => x.href)).not.toContain("/fr/faq");
    } finally {
      await db.navigationItem.update({ where: { id: item.id }, data: { translations: before } });
    }
  });

  it("suggests the items after this one and wraps round", () => {
    const list = ["a", "b", "c", "d"].map((id) => ({ id }));
    expect(following(list, "c", 3).map((x) => x.id)).toEqual(["d", "a", "b"]);
    expect(following(list, "a", 2).map((x) => x.id)).toEqual(["b", "c"]);
    expect(following(list.slice(0, 1), "a", 3)).toEqual([]);
  });

  it("links every trip from related trips, never to itself", async () => {
    const rows = await db.product.findMany({
      where: { status: "PUBLISHED", deletedAt: null, type: "EXCURSION", primaryDestination: { key: "hurghada" } },
      select: { translations: { where: { locale: "en" }, select: { slug: true } } },
    });
    const slugs = rows.flatMap((r) => r.translations.map((x) => x.slug));
    expect(slugs.length).toBeGreaterThan(4);
    const linked = new Map<string, number>();
    for (const slug of slugs) {
      const related = (await readProduct("en", "EXCURSION", slug))!.related.map((x) => x.slug);
      expect(related).toHaveLength(3);
      expect(related).not.toContain(slug);
      for (const r of related) linked.set(r, (linked.get(r) ?? 0) + 1);
    }
    for (const slug of slugs) expect(linked.get(slug), slug).toBe(3);
  });

  it("sends a transfer page that is not written in a language to the English one", async () => {
    const key = "transfers.types";
    const before = await db.companySetting.findUnique({ where: { key } });
    const value = [{ id: "t-080", values: { status: "PUBLISHED" }, text: { en: { name: "Airport" }, de: { name: "Flughafen" } } }];
    await db.companySetting.upsert({ where: { key }, create: { key, value }, update: { value } });
    try {
      const route = { kind: "transfer" as const, slug: "t-080" };
      expect(await detailExists("de", route)).toBe(true);
      expect(await detailExists("fr", route)).toBe(false);
      expect(await movedTo("fr", route)).toBe("/en/premium-transfers/t-080");
      expect(await movedTo("fr", { kind: "transfer", slug: "none" })).toBeNull();
    } finally {
      if (before) await db.companySetting.update({ where: { key }, data: { value: before.value as object } });
      else await db.companySetting.delete({ where: { key } });
    }
  });

  it("redirects a replaced trip to its successor and leaves other removed trips missing", async () => {
    const successor = await db.productTranslation.findFirstOrThrow({
      where: { locale: "de", slug: "marsa-alam-two-person-quad-safari" },
    });
    const old = await db.productTranslation.findMany({ where: { slug: "marsa-alam-quad-safari" } });
    await db.productTranslation.updateMany({ where: { slug: "marsa-alam-quad-safari" }, data: { status: "DRAFT" } });
    try {
      expect(await movedTo("de", { kind: "excursion", slug: "marsa-alam-quad-safari" })).toBe(`/de/excursions/${successor.slug}`);
      expect(await movedTo("de", { kind: "excursion", slug: "pirate-ship-sailing-day" })).toBeNull();
    } finally {
      for (const o of old) await db.productTranslation.update({ where: { id: o.id }, data: { status: o.status } });
    }
  });
});
