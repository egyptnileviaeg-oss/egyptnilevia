import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import type { Locale } from "@/i18n/config";
import { embedFor } from "@/lib/content/embed";
import { integrationConfig } from "@/server/modules/integrations/store";
import * as gq from "./guides";
import { readLogos } from "@/server/modules/cms/brand";
import { readPageHero, type PageHeroKey } from "@/server/modules/cms/page-heroes";
import * as q from "./queries";

/**
 * Request-time, cached access to public content (DECISIONS D-034).
 *
 * `await connection()` keeps database reads out of `next build`, so the build needs no database and
 * pages always show current data. Each query result is then cached in the server process for a few
 * minutes (`"use cache"`) and tagged, so dashboard edits can refresh it at once with `revalidateTag`.
 */
export const CONTENT_TAG = "public-content";

// "use cache" keys on the function and its arguments, so each export gets its own cached function.
async function menus(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readMenus(locale);
}
async function company(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readCompany(locale);
}
async function destinations(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readDestinations(locale);
}
async function destination(locale: Locale, slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readDestination(locale, slug);
}
async function categories(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readCategories(locale);
}
async function productCards(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readProductCards(locale);
}
async function product(locale: Locale, type: "TOUR" | "EXCURSION", slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readProduct(locale, type, slug);
}
async function page(locale: Locale, key: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readPage(locale, key);
}
async function faqs(locale: Locale, group?: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readFaqs(locale, group ? { group } : {});
}
async function homepage(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readHomepageSections(locale);
}
async function reviews(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readLatestReviews(locale);
}
async function articleCategories(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readArticleCategories(locale);
}
async function articleCards(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readArticleCards(locale);
}
async function article(locale: Locale, slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readArticle(locale, slug);
}
async function paymentMethods(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readEnabledPaymentMethods(locale);
}

async function sitemap() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readSitemapEntries();
}

function live<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  return async (...args: A): Promise<R> => {
    await connection();
    return fn(...args);
  };
}

async function testimonials(locale: Locale, take: number) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readTestimonials(locale, take);
}
async function reels(locale: Locale, take: number, place: "home" | "about" = "home") {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readReels(locale, take, embedFor, place);
}
async function banner(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readBanner(locale);
}

async function siteIntegrations() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  const [ga, gtm, gsc] = await Promise.all([
    integrationConfig("google-analytics"),
    integrationConfig("google-tag-manager"),
    integrationConfig("search-console"),
  ]);
  return { gaId: ga?.measurementId ?? null, gtmId: gtm?.containerId ?? null, gscFile: gsc?.verificationFile ?? null };
}
/** Public, non-secret integration values: the GA measurement ID and the Search Console file name (D-062). */
export async function getSiteIntegrations() {
  await connection();
  return siteIntegrations();
}

async function guideCards(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return gq.readGuideCards(locale);
}
async function guide(locale: Locale, slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return gq.readGuide(locale, { slug });
}
async function megaMenu(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return gq.readMegaMenu(locale);
}
async function guideSlugFor(locale: Locale, key: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return gq.readGuideSlugForDestination(locale, key);
}
async function guideSitemap() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return gq.readGuideSitemap();
}

async function logos() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return readLogos();
}

async function pageHero(key: PageHeroKey) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return readPageHero(key);
}

async function transfers(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readTransfers(locale);
}

async function cruiseDetails(locale: Locale, code: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readCruiseDetails(locale, code);
}

async function transferDetails(locale: Locale, id: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readTransferDetails(locale, id);
}

async function tourGuides(locale: Locale) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return q.readTourGuides(locale);
}

export const getTourGuides = live(tourGuides);
export const getLogos = live(logos);
export const getTransferDetails = live(transferDetails);
export const getCruiseDetails = live(cruiseDetails);
export const getTransfers = live(transfers);
/** Banner photo of a landing page chosen in the Homepage Builder (null = page default). */
export const getPageHero = live(pageHero);
export const getGuideCards = live(guideCards);
export const getGuide = live(guide);
export const getMegaMenu = live(megaMenu);
export const getGuideSlugForDestination = live(guideSlugFor);
export const getGuideSitemap = live(guideSitemap);
/** The calendar reads live seat counts, so it is not cached. */
export const getTourCalendar = live(gq.readTourCalendar);
export type { GuideCard, GuideDetail, MegaMenuItem, CalendarDeparture } from "./guides";

export const getMenus = live(menus);
export const getTestimonials = live(testimonials);
export const getReels = live(reels);
export const getBanner = live(banner);
export const getCompany = live(company);
export const getDestinations = live(destinations);
export const getDestination = live(destination);
export const getCategories = live(categories);
export const getProductCards = live(productCards);
export const getProduct = live(product);
export const getPage = live(page);
export const getFaqs = live(faqs);
export const getHomepageSections = live(homepage);
export const getLatestReviews = live(reviews);
export const getArticleCategories = live(articleCategories);
export const getArticleCards = live(articleCards);
export const getArticle = live(article);
export const getPaymentMethods = live(paymentMethods);
export const getSitemapEntries = live(sitemap);

export { applyCatalogueFilters, PAGE_SIZE } from "./queries";
export type {
  TransfersView,
  TransferVehicle,
  TransferCategory,
  ArticleCard,
  ArticleCategoryView,
  BannerView,
  ReelCard,
  TestimonialCard,
  CatalogueFilters,
  CategoryOption,
  CompanyInfo,
  DestinationCard,
  FaqItem,
  HomepageSectionView,
  LocalizedSlugs,
  NavLink,
  ProductCard,
  ProductDetail,
  PublicImage,
  ReviewCard,
} from "./queries";
