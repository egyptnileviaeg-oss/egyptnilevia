import "server-only";
import { db } from "@/server/db";
import { liveDashboardNav } from "@/lib/dashboard/navigation";
import { hasPermission } from "@/server/modules/rbac/permissions";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";

/**
 * Global dashboard search (D-067). Searches only what the signed-in member may open: dashboard
 * sections, bookings, customers, tours and excursions, destinations, enquiries, support, articles
 * and website pages. Each group returns a handful of results that link straight to the record.
 */
export type SearchHit = { group: string; label: string; detail?: string; href: string };

const TAKE = 5;

export async function searchDashboard(actor: StaffActor, raw: string): Promise<SearchHit[]> {
  authorize(actor, "dashboard:view");
  const q = raw.trim().slice(0, 80);
  if (q.length < 2) return [];
  const can = (p: Parameters<typeof hasPermission>[1]) => hasPermission(actor.permissions, p);
  const has = { contains: q };
  const lower = q.toLowerCase();

  const sections: SearchHit[] = liveDashboardNav(actor.permissions)
    .flatMap((g) => g.items.map((i) => ({ group: "Dashboard", label: i.label, detail: g.label, href: i.href })))
    .filter((h) => h.label.toLowerCase().includes(lower) || h.detail.toLowerCase().includes(lower))
    .slice(0, TAKE);

  const none = Promise.resolve([] as SearchHit[]);
  const [bookings, customers, products, destinations, enquiries, tickets, articles, pages] = await Promise.all([
    can("booking:view")
      ? db.booking
          .findMany({
            where: { OR: [{ reference: has }, { contactName: has }, { contactEmail: has }] },
            orderBy: { createdAt: "desc" },
            take: TAKE,
            select: { id: true, reference: true, contactName: true, status: true },
          })
          .then((r) => r.map((b) => ({ group: "Bookings", label: `${b.reference} · ${b.contactName}`, detail: b.status.toLowerCase(), href: `/dashboard/bookings/${b.id}` })))
      : none,
    can("customer:view")
      ? db.user
          .findMany({
            where: { kind: "CUSTOMER", deletedAt: null, OR: [{ name: has }, { email: has }] },
            take: TAKE,
            select: { id: true, name: true, email: true },
          })
          .then((r) => r.map((u) => ({ group: "Customers", label: u.name || u.email, detail: u.email, href: `/dashboard/customers/${u.id}` })))
      : none,
    can("product:view")
      ? db.product
          .findMany({
            where: { deletedAt: null, OR: [{ code: has }, { translations: { some: { locale: "en", title: has } } }] },
            take: TAKE,
            select: { id: true, code: true, type: true, translations: { where: { locale: "en" }, select: { title: true } } },
          })
          .then((r) =>
            r.map((p) => ({
              group: "Tours & excursions",
              label: p.translations[0]?.title ?? p.code,
              detail: `${p.type === "TOUR" ? "Tour" : "Excursion"} · ${p.code}`,
              href: `/dashboard/products/${p.id}`,
            })),
          )
      : none,
    can("product:view")
      ? db.destination
          .findMany({
            where: { deletedAt: null, translations: { some: { locale: "en", name: has } } },
            take: TAKE,
            select: { id: true, translations: { where: { locale: "en" }, select: { name: true } } },
          })
          .then((r) => r.map((d) => ({ group: "Destinations", label: d.translations[0]?.name ?? "", href: `/dashboard/destinations/${d.id}` })))
      : none,
    can("enquiry:view")
      ? db.enquiry
          .findMany({
            where: { OR: [{ name: has }, { email: has }, { subject: has }] },
            orderBy: { createdAt: "desc" },
            take: TAKE,
            select: { id: true, name: true, subject: true },
          })
          .then((r) => r.map((e) => ({ group: "Enquiries", label: e.name, detail: e.subject ?? undefined, href: `/dashboard/enquiries/${e.id}` })))
      : none,
    can("support:view")
      ? db.supportTicket
          .findMany({
            where: { OR: [{ reference: has }, { subject: has }] },
            orderBy: { createdAt: "desc" },
            take: TAKE,
            select: { id: true, reference: true, subject: true },
          })
          .then((r) => r.map((t) => ({ group: "Support", label: `${t.reference} · ${t.subject}`, href: `/dashboard/support/${t.id}` })))
      : none,
    can("content:view")
      ? db.article
          .findMany({
            where: { deletedAt: null, translations: { some: { locale: "en", title: has } } },
            take: TAKE,
            select: { id: true, translations: { where: { locale: "en" }, select: { title: true } } },
          })
          .then((r) => r.map((a) => ({ group: "Blog articles", label: a.translations[0]?.title ?? "", href: `/dashboard/content/articles/${a.id}` })))
      : none,
    can("content:view")
      ? db.page
          .findMany({
            where: { deletedAt: null, translations: { some: { locale: "en", title: has } } },
            take: TAKE,
            select: { id: true, translations: { where: { locale: "en" }, select: { title: true } } },
          })
          .then((r) => r.map((p) => ({ group: "Website pages", label: p.translations[0]?.title ?? "", href: `/dashboard/content/pages/${p.id}` })))
      : none,
  ]);
  return [...sections, ...bookings, ...customers, ...products, ...destinations, ...enquiries, ...tickets, ...articles, ...pages];
}
