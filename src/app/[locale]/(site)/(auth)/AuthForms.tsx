"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { Form } from "react-aria-components";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { TextField } from "@/components/ui/Field";
import { Turnstile } from "@/components/ui/Turnstile";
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

export type SignInExtras = {
  signingIn: string;
  emailPlaceholder: string;
  passwordPlaceholder: string;
  showPassword: string;
  hidePassword: string;
};

const luxeInput =
  "h-12 w-full rounded-xl border border-[#BFD3E6] bg-[#EEF4FB] ps-11 pe-4 text-[0.95rem] text-[#172B40] placeholder:text-[#7A8CA0] " +
  "outline-none transition focus:border-[#0B3558] focus:bg-white focus:ring-4 focus:ring-[#D9A441]/25 aria-[invalid=true]:border-danger-600";

/** Customer sign-in (luxury card): icon fields, password toggle, Turnstile and an animated "Signing in" button. */
export function SignInForm({
  locale,
  labels,
  extras,
  expired,
}: {
  locale: Locale;
  labels: AuthLabels;
  extras: SignInExtras;
  expired?: string;
}) {
  const [state, action, pending] = useActionState(signInAction, initial);
  const [show, setShow] = useState(false);
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const email = state.status === "error" ? state.email : undefined;
  const error = state.status === "error";
  return (
    <form action={action} className="flex flex-col gap-4" aria-busy={pending}>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={next} />
      {expired && params.get("expired") === "1" && state.status === "idle" && <Alert tone="warning">{expired}</Alert>}
      <Status state={state} />
      <div className="flex flex-col gap-2">
        <label htmlFor="signin-email" className="text-sm font-semibold text-[#172B40]">
          {labels.email}
        </label>
        <div className="relative">
          <Mail aria-hidden className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-[#0B3558]" />
          <input
            key={`email-${email ?? ""}`}
            id="signin-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            defaultValue={email}
            placeholder={extras.emailPlaceholder}
            aria-invalid={error || undefined}
            className={luxeInput}
          />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="signin-password" className="text-sm font-semibold text-[#172B40]">
          {labels.password}
        </label>
        <div className="relative">
          <Lock aria-hidden className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-[#0B3558]" />
          <input
            id="signin-password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            required
            maxLength={128}
            placeholder={extras.passwordPlaceholder}
            aria-invalid={error || undefined}
            className={`${luxeInput} pe-12`}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? extras.hidePassword : extras.showPassword}
            aria-pressed={show}
            className="absolute end-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-[#0B3558] outline-none hover:bg-[#0B3558]/10 focus-visible:ring-2 focus-visible:ring-[#D9A441]"
          >
            {show ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
          </button>
        </div>
      </div>
      <Turnstile resetKey={state} language={locale} />
      <button
        type="submit"
        disabled={pending}
        className="luxe-button group relative mt-1 flex h-12 w-full items-center justify-center gap-3 overflow-hidden rounded-full border border-[#D9A441] bg-[#092D49] px-6 text-base font-semibold tracking-wide text-white shadow-[0_14px_30px_-14px_rgba(9,45,73,0.8)] outline-none transition duration-300 hover:-translate-y-0.5 hover:bg-[#0B3558] hover:shadow-[0_20px_36px_-14px_rgba(9,45,73,0.9)] focus-visible:ring-4 focus-visible:ring-[#D9A441]/40 disabled:cursor-wait disabled:hover:translate-y-0"
      >
        {pending ? (
          <>
            <span aria-hidden className="luxe-shimmer absolute inset-0" />
            <span aria-hidden className="relative size-5 animate-spin rounded-full border-2 border-[#D9A441]/30 border-t-[#D9A441]" />
            <span className="relative" role="status">
              {extras.signingIn}
            </span>
          </>
        ) : (
          <>
            {labels.submit}
            <ArrowRight aria-hidden className="size-5 transition-transform duration-300 group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
          </>
        )}
      </button>
    </form>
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
