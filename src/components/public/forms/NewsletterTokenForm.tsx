"use client";

import { useActionState } from "react";
import { newsletterTokenAction, type NewsletterTokenState } from "@/app/[locale]/(site)/actions";
import { SubmitButton } from "./shared";

type Text = { title: string; body: string };

export function NewsletterTokenForm({
  mode,
  token,
  labels,
}: {
  mode: "confirm" | "unsubscribe";
  token: string;
  labels: { ask: Text; done: Text; invalid: Text; button: string; sending: string };
}) {
  const [state, action, pending] = useActionState<NewsletterTokenState, FormData>(newsletterTokenAction, { status: "idle" });
  const text = state.status === "done" ? labels.done : state.status === "invalid" ? labels.invalid : labels.ask;
  return (
    <div role={state.status === "idle" ? undefined : "status"}>
      <h1 className="text-display-lg text-balance text-navy-900">{text.title}</h1>
      <p className="mt-5 text-lg text-grey-700">{text.body}</p>
      {state.status === "idle" && (
        <form action={action} className="mt-8">
          <input type="hidden" name="mode" value={mode} />
          <input type="hidden" name="token" value={token} />
          <SubmitButton pending={pending} label={labels.button} pendingLabel={labels.sending} />
        </form>
      )}
    </div>
  );
}
