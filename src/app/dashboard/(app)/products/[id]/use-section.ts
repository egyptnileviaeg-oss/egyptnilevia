"use client";

import { useState, useTransition } from "react";
import type { ActionState } from "../../action-state";
import { saveProductSectionAction, type ProductSection } from "../actions";

/** Calls the product editor's server action for one section and keeps its last message. */
export function useSection(productId: string, section: ProductSection, locale?: string) {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  const save = (payload: unknown, onDone?: (s: ActionState) => void) =>
    start(async () => {
      const result = await saveProductSectionAction(productId, section, payload, locale);
      setState(result);
      onDone?.(result);
    });
  return { state, pending, save, setState };
}

/** Reads a form into a plain object; repeated names become arrays when listed in `arrays`. */
export function formObject(form: HTMLFormElement, arrays: string[] = []): Record<string, unknown> {
  const data = new FormData(form);
  const out: Record<string, unknown> = {};
  for (const key of new Set(data.keys())) {
    out[key] = arrays.includes(key) ? data.getAll(key).map(String) : String(data.get(key));
  }
  for (const key of arrays) out[key] ??= [];
  for (const el of Array.from(form.elements)) {
    if (el instanceof HTMLInputElement && el.type === "checkbox" && !arrays.includes(el.name) && el.name)
      out[el.name] = el.checked;
  }
  return out;
}
