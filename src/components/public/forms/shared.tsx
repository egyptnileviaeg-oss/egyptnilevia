"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Native form controls styled with the design tokens. Public forms post to server actions and keep
 * working without JavaScript; errors are linked to their fields with aria-describedby.
 */
export const inputClass =
  "block w-full rounded-[2px] border border-grey-300 bg-white px-3.5 py-2.5 text-charcoal-900 outline-none transition-colors focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500/30 aria-[invalid=true]:border-danger-600";

export function Field({
  id,
  label,
  error,
  hint,
  optional,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  optional?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-charcoal-900">
        {label}
        {optional && <span className="ms-1 font-normal text-grey-500">({optional})</span>}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-grey-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}

export function describedBy(id: string, error?: string, hint?: string) {
  return [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
}

/** Hidden from people and assistive technology; bots that fill it are ignored server-side. */
export function Honeypot({ label }: { label: string }) {
  return (
    <div aria-hidden className="absolute -start-[10000px] h-px w-px overflow-hidden">
      <label htmlFor="website">{label}</label>
      <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
    </div>
  );
}

export function SubmitButton({ pending, label, pendingLabel, className }: { pending: boolean; label: string; pendingLabel: string; className?: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className={cn(
        "inline-flex h-12 items-center justify-center rounded-[2px] bg-navy-900 px-6 text-sm font-medium tracking-wide text-ivory-50 transition-colors hover:bg-navy-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:opacity-60",
        className,
      )}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}

export function FormAlert({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-[4px] border p-4 text-sm",
        tone === "error" ? "border-danger-600/30 bg-danger-50 text-danger-600" : "border-success-600/30 bg-success-50 text-success-600",
      )}
    >
      {children}
    </div>
  );
}

export function ConsentBox({ id, label, error }: { id: string; label: ReactNode; error?: string }) {
  return (
    <div>
      <div className="flex items-start gap-3">
        <input
          id={id}
          name="consent"
          type="checkbox"
          required
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-1 size-4 shrink-0 accent-navy-900"
        />
        <label htmlFor={id} className="text-sm text-grey-700">
          {label}
        </label>
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}
