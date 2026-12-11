import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { audit } from "@/server/modules/audit/audit";
import { env } from "@/server/env";
import { authorize, type StaffActor } from "@/server/modules/rbac/authorize";
import { seal, unseal } from "./secrets";

/**
 * Integrations managed from Dashboard → Settings → Integrations (D-062). Each one is stored as a
 * company setting `integration.<id>`: plain fields in clear, secret fields encrypted. Secrets are
 * never sent back to the browser; the page only shows that one is saved and its last characters.
 */
type Field = {
  name: string;
  label: string;
  secret?: boolean;
  options?: { value: string; label: string }[];
  pattern?: RegExp;
  placeholder?: string;
  hint?: string;
  required?: boolean;
};
export const INTEGRATIONS = {
  "google-analytics": {
    name: "Google Analytics 4",
    about: "Visitor statistics for the website. Loaded only after a visitor accepts statistics cookies.",
    fields: [
      {
        name: "measurementId",
        label: "Measurement ID",
        pattern: /^G-[A-Z0-9]{4,20}$/,
        placeholder: "G-XXXXXXXXXX",
        hint: "Google Analytics → Admin → Data streams → your web stream.",
        required: true,
      },
    ],
  },
  "google-tag-manager": {
    name: "Google Tag Manager",
    about:
      "Loads your Tag Manager container on every website page, only after a visitor accepts statistics cookies.",
    fields: [
      {
        name: "containerId",
        label: "Container ID",
        pattern: /^GTM-[A-Z0-9]{4,20}$/,
        placeholder: "GTM-XXXXXXX",
        hint: "Tag Manager → your container → the ID at the top (starts with GTM-).",
        required: true,
      },
    ],
  },
  "search-console": {
    name: "Google Search Console",
    about:
      "Proves to Google that you own the website, so you can see search performance and submit the sitemap.",
    fields: [
      {
        name: "verificationFile",
        label: "HTML file name",
        pattern: /^google[a-z0-9]{8,40}\.html$/,
        placeholder: "google1234567890abcdef.html",
        hint: "Search Console → Add property → URL prefix → HTML file. Paste only the file name; we serve the file for you.",
        required: true,
      },
    ],
  },
  paypal: {
    name: "PayPal",
    about: "Card and PayPal payments online (Orders v2). Use sandbox to test before taking real money.",
    fields: [
      {
        name: "mode",
        label: "Mode",
        options: [
          { value: "sandbox", label: "Sandbox (test money)" },
          { value: "live", label: "Live (real money)" },
        ],
        required: true,
      },
      { name: "clientId", label: "Client ID", pattern: /^[A-Za-z0-9_-]{10,200}$/, required: true },
      {
        name: "clientSecret",
        label: "Secret",
        secret: true,
        pattern: /^[A-Za-z0-9_-]{10,200}$/,
        required: true,
      },
      {
        name: "webhookId",
        label: "Webhook ID",
        pattern: /^[A-Za-z0-9_-]{5,64}$/,
        hint: "Add a webhook in your PayPal app pointing to /api/webhooks/paypal, then paste its ID.",
      },
    ],
  },
} satisfies Record<string, { name: string; about: string; fields: Field[] }>;
export type IntegrationId = keyof typeof INTEGRATIONS;
const IDS = Object.keys(INTEGRATIONS) as IntegrationId[];

type Stored = { enabled: boolean; values: Record<string, string>; secrets: Record<string, string> };

async function read(id: IntegrationId): Promise<Stored | null> {
  const row = await db.companySetting.findUnique({ where: { key: `integration.${id}` } });
  return row ? (row.value as Stored) : null;
}

/** For the dashboard page: plain values, and for secrets only whether one is saved. */
export async function listIntegrations(actor: StaffActor) {
  authorize(actor, "settings:manage");
  const rows = await db.companySetting.findMany({ where: { key: { startsWith: "integration." } } });
  const e = env();
  return IDS.map((id) => {
    const s = rows.find((r) => r.key === `integration.${id}`)?.value as Stored | undefined;
    const def = INTEGRATIONS[id];
    const fromEnv = id === "paypal" && !s && !!(e.PAYPAL_CLIENT_ID && e.PAYPAL_CLIENT_SECRET);
    return {
      id,
      ...def,
      fields: (def.fields as Field[]).map((f) => ({
        name: f.name,
        label: f.label,
        secret: f.secret,
        options: f.options,
        placeholder: f.placeholder,
        hint: f.hint,
        value: f.secret ? "" : (s?.values[f.name] ?? ""),
        saved: f.secret ? secretHint(s?.secrets[f.name]) : null,
      })),
      enabled: s?.enabled ?? fromEnv,
      source: s ? ("dashboard" as const) : fromEnv ? ("environment" as const) : ("none" as const),
    };
  });
}

function secretHint(sealed: string | undefined): string | null {
  if (!sealed) return null;
  const plain = unseal(sealed);
  return plain ? `Saved, ending in ${plain.slice(-4)}` : "Saved, but unreadable: enter it again";
}

export class IntegrationError extends Error {}

export async function saveIntegration(actor: StaffActor, idRaw: string, raw: Record<string, unknown>) {
  authorize(actor, "settings:manage");
  const id = z.enum(IDS as [IntegrationId, ...IntegrationId[]]).parse(idRaw);
  const def = INTEGRATIONS[id];
  const prev = await read(id);
  const enabled = raw.enabled === true;
  const values: Record<string, string> = {};
  const secrets: Record<string, string> = { ...(prev?.secrets ?? {}) };
  for (const f of def.fields as Field[]) {
    const v = typeof raw[f.name] === "string" ? (raw[f.name] as string).trim() : "";
    if (f.secret) {
      if (raw[`clear_${f.name}`] === true) delete secrets[f.name];
      if (v) {
        if (f.pattern && !f.pattern.test(v)) throw new IntegrationError(`${f.label} does not look right.`);
        secrets[f.name] = seal(v);
      }
      if (enabled && f.required && !secrets[f.name])
        throw new IntegrationError(`Add the ${f.label} before switching it on.`);
      continue;
    }
    if (v && f.options && !f.options.some((o) => o.value === v))
      throw new IntegrationError(`Choose a ${f.label}.`);
    if (v && f.pattern && !f.pattern.test(v)) throw new IntegrationError(`${f.label} does not look right.`);
    if (enabled && f.required && !v) throw new IntegrationError(`Add the ${f.label} before switching it on.`);
    if (v) values[f.name] = v;
  }
  const value: Stored = { enabled, values, secrets };
  await db.$transaction(async (tx) => {
    await tx.companySetting.upsert({
      where: { key: `integration.${id}` },
      create: { key: `integration.${id}`, value, updatedById: actor.userId },
      update: { value, updatedById: actor.userId },
    });
    await audit(
      {
        actorId: actor.userId,
        action: "integration.update",
        entityType: "Integration",
        entityId: id,
        // Field names only: secret values never reach the audit log.
        after: { enabled, values, secrets: Object.keys(secrets) },
        ipAddress: actor.ipAddress,
      },
      tx,
    );
  });
  return id;
}

/** Values the running site needs; secrets decrypted. Null when switched off or incomplete. */
export async function integrationConfig(id: IntegrationId): Promise<Record<string, string> | null> {
  const s = await read(id);
  if (!s?.enabled) return null;
  const out: Record<string, string> = { ...s.values };
  for (const [k, v] of Object.entries(s.secrets)) {
    const plain = unseal(v);
    if (!plain) return null;
    out[k] = plain;
  }
  return out;
}

/** Whether a saved row exists at all (then it wins over environment variables, even when off). */
export async function integrationSaved(id: IntegrationId): Promise<boolean> {
  return !!(await read(id));
}
