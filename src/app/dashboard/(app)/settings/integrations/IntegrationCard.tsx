"use client";

import { BarChart3, CheckCircle2, Tags, CreditCard, KeyRound, type LucideIcon, Search } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import type { ActionState } from "../../action-state";
import { hintText, inputClass, labelText, Message, primaryButton, secondaryButton } from "../../form-bits";
import { saveIntegrationAction, testPayPalAction } from "./actions";

const ICON: Record<string, { icon: LucideIcon; tint: string }> = {
  "google-analytics": { icon: BarChart3, tint: "from-[#fff1e0] to-[#ffe2bf] text-[#b45309]" },
  "google-tag-manager": { icon: Tags, tint: "from-[#e0f2fe] to-[#bae6fd] text-[#0369a1]" },
  "search-console": { icon: Search, tint: "from-admin-soft to-admin-sky text-admin-royal" },
  paypal: { icon: CreditCard, tint: "from-admin-lavender to-[#e2dbff] text-admin-violet" },
};

type Field = {
  name: string;
  label: string;
  secret?: boolean;
  options?: { value: string; label: string }[];
  placeholder?: string;
  hint?: string;
  value: string;
  saved: string | null;
};

export function IntegrationCard({
  id,
  name,
  about,
  enabled,
  source,
  fields,
}: {
  id: string;
  name: string;
  about: string;
  enabled: boolean;
  source: "dashboard" | "environment" | "none";
  fields: Field[];
}) {
  const [state, action, pending] = useActionState(saveIntegrationAction.bind(null, id), {
    status: "idle",
  } as ActionState);
  const [test, setTest] = useState<ActionState>({ status: "idle" });
  const [testing, startTest] = useTransition();
  const v = ICON[id] ?? ICON.paypal!;
  return (
    <form
      action={action}
      className="flex flex-col gap-4 rounded-2xl border border-grey-200 bg-white p-5 shadow-card transition hover:shadow-lift"
    >
      <div className="flex items-start gap-3.5">
        <span
          aria-hidden
          className={`grid size-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${v.tint}`}
        >
          <v.icon className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold text-admin-900">
            {name}
            {enabled ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-success-50 px-2 py-0.5 text-xs font-semibold text-success-600">
                <CheckCircle2 aria-hidden className="size-3.5" /> Connected
              </span>
            ) : (
              <span className="rounded-full bg-grey-100 px-2 py-0.5 text-xs font-semibold text-grey-700">
                Off
              </span>
            )}
          </h2>
          <p className="mt-1 text-[0.84rem] text-grey-700">{about}</p>
          {source === "environment" && (
            <p className={`${hintText} mt-1`}>
              Currently using keys from the hosting environment. Saving here replaces them.
            </p>
          )}
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm font-medium text-admin-900">
        <input type="checkbox" name="enabled" defaultChecked={enabled} className="size-4" />
        Switched on
      </label>
      <div className={`grid gap-3 ${fields.length > 1 ? "sm:grid-cols-2" : ""}`}>
        {fields.map((f) => (
          <label key={f.name} className="flex flex-col gap-1">
            <span className={labelText}>
              {f.secret && <KeyRound aria-hidden className="me-1 inline size-3.5 text-admin-violet" />}
              {f.label}
            </span>
            {f.options ? (
              <select name={f.name} defaultValue={f.value || f.options[0]!.value} className={inputClass}>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                name={f.name}
                type={f.secret ? "password" : "text"}
                autoComplete="off"
                spellCheck={false}
                defaultValue={f.value}
                placeholder={f.secret && f.saved ? "Leave empty to keep the saved one" : f.placeholder}
                className={inputClass}
              />
            )}
            {f.secret && f.saved && (
              <span className={`${hintText} flex flex-wrap items-center gap-2`}>
                {f.saved}
                <span className="inline-flex items-center gap-1">
                  <input type="checkbox" name={`clear_${f.name}`} className="size-3.5" /> remove it
                </span>
              </span>
            )}
            {f.hint && <span className={hintText}>{f.hint}</span>}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Saving…" : "Save"}
        </button>
        {id === "paypal" && (
          <button
            type="button"
            disabled={testing}
            onClick={() => startTest(async () => setTest(await testPayPalAction()))}
            className={secondaryButton}
          >
            {testing ? "Testing…" : "Test connection"}
          </button>
        )}
      </div>
      <Message state={state} />
      <Message state={test} />
    </form>
  );
}
