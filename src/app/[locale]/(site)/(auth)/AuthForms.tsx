"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { Form } from "react-aria-components";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { TextField } from "@/components/ui/Field";
import type { Locale } from "@/i18n/config";
import {
  forgotPasswordAction,
  resetPasswordAction,
  signInAction,
  signUpAction,
  verifySignInAction,
  type AuthFormState,
} from "./actions";

const initial: AuthFormState = { status: "idle" };

export type AuthLabels = {
  email: string;
  password: string;
  newPassword: string;
  fullName: string;
  passwordHint: string;
  submit: string;
  submitting: string;
  privacyNote?: string;
  backToSignIn: string;
  requestNewLink: string;
  resetInvalid: string;
  checkEmailTitle?: string;
};

function Status({ state, successTitle }: { state: AuthFormState; successTitle?: string }) {
  if (state.status === "error") return <Alert tone="error">{state.message}</Alert>;
  if (state.status === "success") {
    return (
      <div role="status">
        <Alert tone="success" title={successTitle}>
          {state.message}
        </Alert>
      </div>
    );
  }
  return null;
}

export function SignInForm({
  locale,
  labels,
  expired,
}: {
  locale: Locale;
  labels: AuthLabels;
  expired?: string;
}) {
  const [state, action, pending] = useActionState(signInAction, initial);
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const email = state.status === "error" ? state.email : undefined;
  return (
    <Form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={next} />
      {expired && params.get("expired") === "1" && state.status === "idle" && (
        <Alert tone="warning">{expired}</Alert>
      )}
      <Status state={state} />
      <TextField
        key={`email-${email ?? ""}`}
        name="email"
        type="email"
        autoComplete="email"
        label={labels.email}
        defaultValue={email}
        isRequired
      />
      <TextField
        name="password"
        type="password"
        autoComplete="current-password"
        label={labels.password}
        isRequired
      />
      <Button type="submit" isPending={pending} className="mt-1 w-full">
        {pending ? labels.submitting : labels.submit}
      </Button>
    </Form>
  );
}

export function SignUpForm({ locale, labels }: { locale: Locale; labels: AuthLabels }) {
  const [state, action, pending] = useActionState(signUpAction, initial);
  if (state.status === "success") return <Status state={state} successTitle={labels.checkEmailTitle} />;
  const prev = state.status === "error" ? state : undefined;
  return (
    <Form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="locale" value={locale} />
      <Status state={state} />
      <TextField
        key={`name-${prev?.name ?? ""}`}
        name="name"
        autoComplete="name"
        label={labels.fullName}
        defaultValue={prev?.name}
        minLength={2}
        maxLength={120}
        isRequired
      />
      <TextField
        key={`email-${prev?.email ?? ""}`}
        name="email"
        type="email"
        autoComplete="email"
        label={labels.email}
        defaultValue={prev?.email}
        isRequired
      />
      <TextField
        name="password"
        type="password"
        autoComplete="new-password"
        label={labels.password}
        description={labels.passwordHint}
        minLength={10}
        maxLength={128}
        isRequired
      />
      {labels.privacyNote && <p className="text-sm text-grey-500">{labels.privacyNote}</p>}
      <Button type="submit" isPending={pending} className="w-full">
        {pending ? labels.submitting : labels.submit}
      </Button>
    </Form>
  );
}

export function ForgotPasswordForm({ locale, labels }: { locale: Locale; labels: AuthLabels }) {
  const [state, action, pending] = useActionState(forgotPasswordAction, initial);
  if (state.status === "success") return <Status state={state} />;
  return (
    <Form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="locale" value={locale} />
      <Status state={state} />
      <TextField name="email" type="email" autoComplete="email" label={labels.email} isRequired />
      <Button type="submit" isPending={pending} className="w-full">
        {pending ? labels.submitting : labels.submit}
      </Button>
    </Form>
  );
}

export function ResetPasswordForm({ locale, labels }: { locale: Locale; labels: AuthLabels }) {
  const [state, action, pending] = useActionState(resetPasswordAction, initial);
  const params = useSearchParams();
  const token = params.get("token");
  if (!token || params.get("error")) {
    return (
      <div className="flex flex-col gap-5">
        <Alert tone="error">{labels.resetInvalid}</Alert>
        <Link href={`/${locale}/forgot-password`} className="text-sm font-medium text-blue-600 underline">
          {labels.requestNewLink}
        </Link>
      </div>
    );
  }
  if (state.status === "success") {
    return (
      <div className="flex flex-col gap-5">
        <Status state={state} />
        <Link href={`/${locale}/login`} className="text-sm font-medium text-blue-600 underline">
          {labels.backToSignIn}
        </Link>
      </div>
    );
  }
  return (
    <Form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="token" value={token} />
      <Status state={state} />
      <TextField
        name="password"
        type="password"
        autoComplete="new-password"
        label={labels.newPassword}
        description={labels.passwordHint}
        minLength={10}
        maxLength={128}
        isRequired
      />
      <Button type="submit" isPending={pending} className="w-full">
        {pending ? labels.submitting : labels.submit}
      </Button>
    </Form>
  );
}

export type VerifyLabels = {
  code: string;
  backupCode: string;
  useBackup: string;
  useApp: string;
  submit: string;
  submitting: string;
};

/** Second step of sign-in for accounts with two-step sign-in: an app code, or one backup code. */
export function VerifySignInForm({ locale, labels }: { locale: Locale; labels: VerifyLabels }) {
  const [state, action, pending] = useActionState(verifySignInAction, initial);
  const next = useSearchParams().get("next") ?? "";
  const [backup, setBackup] = useState(false);
  return (
    <Form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="method" value={backup ? "backup" : "totp"} />
      <Status state={state} />
      <TextField
        key={backup ? "backup" : "totp"}
        name="code"
        autoComplete="one-time-code"
        inputMode={backup ? "text" : "numeric"}
        label={backup ? labels.backupCode : labels.code}
        isRequired
        autoFocus
      />
      <Button type="submit" isPending={pending} className="mt-1 w-full">
        {pending ? labels.submitting : labels.submit}
      </Button>
      <button
        type="button"
        onClick={() => setBackup((b) => !b)}
        className="self-start text-sm font-medium text-blue-600 underline"
      >
        {backup ? labels.useApp : labels.useBackup}
      </button>
    </Form>
  );
}
