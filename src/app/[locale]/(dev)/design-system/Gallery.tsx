"use client";

import { CalendarX2 } from "lucide-react";
import { useState } from "react";
import { Logo, type LogoVariant } from "@/components/brand/Logo";
import { CustomerShell } from "@/components/shells/CustomerShell";
import { DashboardShell } from "@/components/shells/DashboardShell";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Checkbox, CheckboxGroup, RadioGroup, Switch } from "@/components/ui/Choice";
import { DataTable } from "@/components/ui/DataTable";
import { DatePicker, NumberField } from "@/components/ui/DateField";
import { Alert, ToastProvider, useToast } from "@/components/ui/Feedback";
import { TextField } from "@/components/ui/Field";
import { FileDropZone } from "@/components/ui/FileDropZone";
import { Breadcrumbs, Pagination, Stepper, Tabs } from "@/components/ui/Navigation";
import { ConfirmDialog, Drawer, Menu, Modal, Tooltip } from "@/components/ui/Overlay";
import { Price } from "@/components/ui/Price";
import { ComboBox, Select } from "@/components/ui/Select";
import { EmptyState, ErrorState, Skeleton, StatusPill } from "@/components/ui/States";
import type { Locale } from "@/i18n/config";
import { interpolate } from "@/i18n/format";
import type { Messages } from "@/i18n/messages/en";
import { visibleDashboardNav } from "@/lib/dashboard/navigation";

/*
 * Sample values below exist only to demonstrate components on this non-production preview page.
 * They are never used by application pages.
 */
const swatches = [
  ["navy-950", "#00142B"],
  ["navy-900", "#011F42"],
  ["navy-700", "#1A3D69"],
  ["blue-500", "#3A6A93"],
  ["blue-100", "#E3ECF4"],
  ["ivory-50", "#FAF7F2"],
  ["grey-100", "#F2F3F5"],
  ["grey-300", "#D5D9DF"],
  ["grey-500", "#5F6773"],
  ["charcoal-900", "#1C1F24"],
  ["gold-500 (accent only)", "#BF8B34"],
] as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-grey-200 py-12">
      <h2 className="eyebrow mb-8 text-grey-500">{title}</h2>
      {children}
    </section>
  );
}

function ToastDemo() {
  const { notify } = useToast();
  return (
    <div className="flex flex-wrap gap-3">
      <Button variant="secondary" size="sm" onPress={() => notify("Saved successfully.", "success")}>
        Success toast
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onPress={() => notify("Could not save. Please try again.", "error")}
      >
        Error toast
      </Button>
    </div>
  );
}

export function DesignSystemGallery({
  locale,
  intlLocale,
  t,
}: {
  locale: Locale;
  intlLocale: string;
  t: Messages;
}) {
  const [modal, setModal] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [files, setFiles] = useState<string[]>([]);
  const logos: [LogoVariant, string][] = [
    ["full-color", "bg-white"],
    ["full-mono-navy", "bg-ivory-50"],
    ["full-reversed", "bg-navy-950"],
    ["full-mono-ivory", "bg-navy-900"],
  ];

  return (
    <ToastProvider dismissLabel={t.common.close}>
      <div className="container-page py-16">
        <header className="mb-4">
          <p className="eyebrow mb-3 text-grey-500">Egypt Nilevia · Phase 1</p>
          <h1 className="text-display-lg text-navy-900">Design system</h1>
          <p className="mt-3 max-w-2xl text-grey-700">
            Tokens, brand assets and components for the public site, customer portal and dashboard. Locale:{" "}
            <strong>{locale}</strong>.
          </p>
        </header>

        <Section title="Logo variants (from supplied artwork)">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {logos.map(([v, bg]) => (
              <figure
                key={v}
                className={`flex flex-col items-center gap-4 rounded-[6px] border border-grey-200 p-8 ${bg}`}
              >
                <Logo variant={v} height={120} alt={`Logo ${v}`} />
                <figcaption
                  className={`text-xs ${bg.includes("navy") ? "text-ivory-50/70" : "text-grey-500"}`}
                >
                  {v}
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-8 rounded-[6px] border border-grey-200 p-6">
              <Logo variant="mark-color" height={64} alt="Mark" />
              <Logo variant="wordmark-color" height={40} alt="Wordmark" />
            </div>
            <div className="flex items-center gap-8 rounded-[6px] bg-navy-950 p-6">
              <Logo variant="mark-reversed" height={64} alt="Mark reversed" />
              <Logo variant="wordmark-reversed" height={40} alt="Wordmark reversed" />
            </div>
          </div>
        </Section>

        <Section title="Colour">
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {swatches.map(([name, hex]) => (
              <li key={name}>
                <div className="h-16 rounded-[4px] border border-grey-200" style={{ background: hex }} />
                <p className="mt-2 text-xs font-medium text-charcoal-900">{name}</p>
                <p className="font-mono text-xs text-grey-500">{hex}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Typography">
          <div className="space-y-5">
            <p className="text-display-xl text-navy-900">{t.home.heroTitle}</p>
            <p className="text-display-lg text-navy-900">{t.nav.destinations}</p>
            <p className="text-display-md text-navy-900">{t.footer.nile}</p>
            <p className="eyebrow text-navy-900">{t.footer.heritage}</p>
            <p className="max-w-2xl text-lg text-grey-700">{t.home.heroBody}</p>
            <p className="max-w-2xl text-sm text-grey-500">{t.meta.description}</p>
          </div>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-wrap items-center gap-3">
            <Button>{t.home.ctaExplore}</Button>
            <Button variant="secondary">{t.home.ctaDesign}</Button>
            <Button variant="ghost">{t.common.cancel}</Button>
            <Button variant="danger">Delete</Button>
            <Button isDisabled>Disabled</Button>
            <Button isPending>Pending</Button>
            <ButtonLink href={`/${locale}`} variant="secondary" size="sm">
              {t.nav.home}
            </ButtonLink>
          </div>
          <div className="mt-4 flex flex-wrap gap-3 bg-navy-950 p-6">
            <Button variant="inverse">{t.home.ctaDesign}</Button>
          </div>
        </Section>

        <Section title="Form controls">
          <div className="grid max-w-4xl gap-6 md:grid-cols-2">
            <TextField label="Full name" isRequired autoComplete="name" />
            <TextField
              label="Email"
              type="email"
              description="We send your booking confirmation here."
              autoComplete="email"
            />
            <TextField
              label="Invalid field"
              isInvalid
              errorMessage="Please enter a valid email address."
              defaultValue="name@"
            />
            <Select
              label="Preferred contact"
              placeholder="Choose…"
              options={[
                { id: "email", label: "Email" },
                { id: "phone", label: "Phone" },
                { id: "whatsapp", label: "WhatsApp" },
              ]}
            />
            <ComboBox
              label="Country"
              placeholder="Search countries"
              options={[
                { id: "DE", label: "Germany" },
                { id: "IT", label: "Italy" },
                { id: "GB", label: "United Kingdom" },
                { id: "EG", label: "Egypt" },
              ]}
            />
            <DatePicker label="Travel date" />
            <NumberField label="Adults" minValue={1} maxValue={20} defaultValue={2} />
            <TextField label="Notes" multiline description={t.common.optional} />
            <CheckboxGroup label="Interests">
              <Checkbox value="history">History and ancient sites</Checkbox>
              <Checkbox value="sea">Beaches and the Red Sea</Checkbox>
              <Checkbox value="desert">Desert and adventure</Checkbox>
            </CheckboxGroup>
            <RadioGroup
              label="Tour style"
              defaultValue="private"
              options={[
                { id: "private", label: "Private tour" },
                { id: "group", label: "Small group" },
                { id: "help", label: "Help me choose" },
              ]}
            />
            <Switch defaultSelected>My travel dates are flexible</Switch>
          </div>
        </Section>

        <Section title="Navigation">
          <div className="space-y-8">
            <Breadcrumbs
              label="Breadcrumb"
              items={[
                { href: `/${locale}`, label: t.nav.home },
                { href: `/${locale}/destinations`, label: t.nav.destinations },
                { label: t.footer.nile },
              ]}
            />
            <Stepper
              label="Booking progress"
              current={1}
              steps={["Date", "Travellers", "Review", "Payment"]}
            />
            <Pagination
              page={3}
              total={9}
              hrefFor={(p) => `/${locale}/design-system?page=${p}`}
              labels={{
                nav: "Pagination",
                previous: t.common.previous,
                next: t.common.next,
                page: (n) => interpolate(t.common.page, { page: n, total: 9 }),
              }}
            />
            <Tabs
              label="Product sections"
              tabs={[
                {
                  id: "overview",
                  title: "Overview",
                  content: <p className="text-grey-700">Overview panel.</p>,
                },
                {
                  id: "itinerary",
                  title: "Itinerary",
                  content: <p className="text-grey-700">Itinerary panel.</p>,
                },
                { id: "faq", title: "FAQ", content: <p className="text-grey-700">FAQ panel.</p> },
              ]}
            />
          </div>
        </Section>

        <Section title="Overlays">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onPress={() => setModal(true)}>
              Open modal
            </Button>
            <Button variant="secondary" onPress={() => setDrawer(true)}>
              Open drawer
            </Button>
            <Button variant="danger" onPress={() => setConfirm(true)}>
              Delete media…
            </Button>
            <Menu
              label="Row actions"
              trigger={<span className="text-sm text-navy-900">Actions ▾</span>}
              items={[
                { id: "view", label: "View" },
                { id: "edit", label: "Edit" },
                { id: "cancel", label: "Cancel booking", danger: true },
              ]}
              onAction={() => {}}
            />
            <Tooltip content="Booking reference format: NLV-XXXX-XXXX">
              <Button variant="ghost" size="sm">
                Tooltip
              </Button>
            </Tooltip>
            <ToastDemo />
          </div>
          <Modal
            isOpen={modal}
            onOpenChange={setModal}
            title="Modal title"
            closeLabel={t.common.close}
            footer={<Button onPress={() => setModal(false)}>{t.common.confirm}</Button>}
          >
            <p className="text-grey-700">Focus is trapped here; Escape closes the dialog.</p>
          </Modal>
          <Drawer isOpen={drawer} onOpenChange={setDrawer} title="Edit departure" closeLabel={t.common.close}>
            <div className="space-y-5">
              <DatePicker label="Departure date" />
              <NumberField label="Capacity" minValue={1} defaultValue={12} />
            </div>
          </Drawer>
          <ConfirmDialog
            isOpen={confirm}
            onOpenChange={setConfirm}
            title="Delete image?"
            destructive
            message="This image is not used by any published content. It will move to Trash for 30 days."
            confirmLabel="Delete"
            cancelLabel={t.common.cancel}
            closeLabel={t.common.close}
            typedConfirmation={{ label: "Type DELETE to confirm", value: "DELETE" }}
            onConfirm={() => {}}
          />
        </Section>

        <Section title="Status, feedback and states">
          <div className="flex flex-wrap gap-2">
            <StatusPill tone="warning">Pending</StatusPill>
            <StatusPill tone="info">Awaiting Payment</StatusPill>
            <StatusPill tone="success">Confirmed</StatusPill>
            <StatusPill tone="neutral">Completed</StatusPill>
            <StatusPill tone="danger">Cancelled</StatusPill>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Alert tone="info" title="Prices in other currencies">
              {t.common.estimateNote}
            </Alert>
            <Alert tone="error" title="Payment rejected">
              The transfer reference did not match. Please upload a new receipt.
            </Alert>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-[6px] border border-grey-200">
              <EmptyState
                icon={CalendarX2}
                title="No departures"
                description="There are no departures in this date range."
              />
            </div>
            <ErrorState
              title="Could not load bookings"
              description="Please try again in a moment."
              reference="REQ-7F3A2"
            />
            <div className="space-y-3 rounded-[6px] border border-grey-200 p-6">
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          </div>
          <p className="mt-6 text-lg text-navy-900">
            <Price amount="1250.50" currency="USD" locale={intlLocale} /> ·{" "}
            <Price
              amount="61234.75"
              currency="EGP"
              locale={intlLocale}
              isEstimate
              estimateLabel={t.common.estimateNote}
            />
          </p>
        </Section>

        <Section title="Data table">
          <DataTable
            label="Bookings"
            columns={[
              {
                id: "ref",
                header: "Reference",
                cell: (r) => <span className="font-mono">{r.ref}</span>,
                isRowHeader: true,
              },
              { id: "date", header: "Travel date", cell: (r) => r.date, sortable: true },
              {
                id: "status",
                header: "Status",
                cell: (r) => <StatusPill tone={r.tone}>{r.status}</StatusPill>,
              },
              {
                id: "total",
                header: "Total",
                cell: (r) => <Price amount={r.total} currency="USD" locale={intlLocale} />,
                align: "end",
              },
            ]}
            rows={[
              {
                id: "1",
                ref: "NLV-7K3Q-92HD",
                date: "2027-02-14",
                status: "Confirmed",
                tone: "success" as const,
                total: "420.00",
              },
              {
                id: "2",
                ref: "NLV-P4MX-1T8B",
                date: "2027-02-16",
                status: "Pending",
                tone: "warning" as const,
                total: "1280.00",
              },
            ]}
            emptyState={<EmptyState title="No bookings" />}
          />
        </Section>

        <Section title="File upload">
          <FileDropZone
            label="Upload images"
            hint="JPEG, PNG, WebP or AVIF · up to 20 MB"
            browseLabel="Browse files"
            accept={["image/jpeg", "image/png", "image/webp", "image/avif"]}
            maxBytes={20 * 1024 * 1024}
            multiple
            onFiles={(f) => setFiles(f.map((x) => x.name))}
          />
          {files.length > 0 && <p className="mt-3 text-sm text-grey-700">Selected: {files.join(", ")}</p>}
        </Section>

        <Section title="Customer portal shell">
          <div className="overflow-hidden rounded-[6px] border border-grey-200">
            <CustomerShell
              title="My bookings"
              activeHref="#bookings"
              nav={[
                { href: "#dashboard", label: "Overview" },
                { href: "#bookings", label: "Bookings" },
                { href: "#payments", label: "Payments" },
                { href: "#favorites", label: "Saved" },
                { href: "#settings", label: "Settings" },
              ]}
            >
              <EmptyState
                icon={CalendarX2}
                title="No bookings yet"
                description="When you book a tour, it will appear here."
              />
            </CustomerShell>
          </div>
        </Section>

        <Section title="Dashboard shell (Booking Manager permissions)">
          <div className="overflow-hidden rounded-[6px] border border-grey-200">
            <DashboardShell
              title="All Bookings"
              userName="Booking Manager"
              activeHref="/dashboard/bookings"
              nav={visibleDashboardNav(
                new Set([
                  "dashboard:view",
                  "booking:view",
                  "booking:create",
                  "booking:confirm",
                  "enquiry:view",
                  "customer:view",
                ]),
              )}
            >
              <div className="rounded-[6px] border border-grey-200 bg-white">
                <EmptyState
                  icon={CalendarX2}
                  title="No bookings"
                  description="Bookings appear here once the booking engine is live (Phase 4)."
                />
              </div>
            </DashboardShell>
          </div>
        </Section>
      </div>
    </ToastProvider>
  );
}
