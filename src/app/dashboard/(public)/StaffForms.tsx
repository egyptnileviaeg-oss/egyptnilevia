"use client";

import { Turnstile } from "@/components/ui/Turnstile";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { Form } from "react-aria-components";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { TextField } from "@/components/ui/Field";
import {
  acceptInvitationAction,
  beginTwoFactorAction,
  confirmTwoFactorAction,
  staffForgotPasswordAction,
  staffResetPasswordAction,
  staffSecondFactorAction,
  staffSignInAction,
  type StaffFormState,
} from "./actions";

const idle: StaffFormState = { status: "idle" };
const linkClass = "text-sm font-medium text-blue-600 underline";

function ErrorAlert({ state }: { state: StaffFormState }) {
  if (state.status === "error") return <Alert tone="error">{state.message}</Alert>;
  if (state.status === "two-factor" && state.message) return <Alert tone="error">{state.message}</Alert>;
  return null;
}

function CodeStep() {
  const [state, action, pending] = useActionState(staffSecondFactorAction, {
    status: "two-factor",
  } as StaffFormState);
  const [method, setMethod] = useState<"totp" | "backup">("totp");
  return (
    <Form action={action} className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-semibold text-navy-900">Two-factor authentication</h1>
        <p className="mt-2 text-grey-700">
          {method === "totp"
            ? "Enter the 6-digit code from your authenticator app."
            : "Enter one of your backup codes. Each code works once."}
        </p>
      </div>
      <ErrorAlert state={state} />
      <input type="hidden" name="method" value={method} />
      <TextField
        key={method}
        name="code"
        label={method === "totp" ? "Authentication code" : "Backup code"}
        autoComplete="one-time-code"
        inputMode={method === "totp" ? "numeric" : "text"}
        autoFocus
        isRequired
      />
      <Button type="submit" isPending={pending} className="w-full">
        Verify
      </Button>
      <button
        type="button"
        className={`${linkClass} self-start`}
        onClick={() => setMethod(method === "totp" ? "backup" : "totp")}
      >
        {method === "totp" ? "Use a backup code instead" : "Use the authenticator app instead"}
      </button>
    </Form>
  );
}

export function StaffSignInForm() {
  const [state, action, pending] = useActionState(staffSignInAction, idle);
  const params = useSearchParams();
  if (state.status === "two-factor") return <CodeStep />;
  const email = state.status === "error" ? state.email : undefined;
  return (
    <Form action={action} className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-semibold text-navy-900">Staff sign-in</h1>
        <p className="mt-2 text-grey-700">For the Egypt Nilevia team. Customers sign in on the website.</p>
      </div>
      {params.get("welcome") && (
        <Alert tone="success">Your account is ready. Sign in, then set up two-factor authentication.</Alert>
      )}
      {params.get("expired") && (
        <Alert tone="info">Your session ended after 12 hours. Please sign in again.</Alert>
      )}
      <ErrorAlert state={state} />
      <TextField
        key={email ?? ""}
        name="email"
        type="email"
        label="Work email"
        autoComplete="username"
        defaultValue={email}
        isRequired
      />
      <TextField
        name="password"
        type="password"
        label="Password"
        autoComplete="current-password"
        isRequired
      />
      <Turnstile resetKey={state} language="en" />
      <Button type="submit" isPending={pending} className="w-full">
        {pending ? "Signing in…" : "Continue"}
      </Button>
      <Link href="/dashboard/forgot-password" className={linkClass}>
        Forgot your password?
      </Link>
    </Form>
  );
}

export function StaffForgotForm() {
  const [state, action, pending] = useActionState(staffForgotPasswordAction, idle);
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-semibold text-navy-900">Reset your password</h1>
        <p className="mt-2 text-grey-700">We will email a reset link to your work address.</p>
      </div>
      {state.status === "success" ? (
        <div role="status">
          <Alert tone="success">{state.message}</Alert>
        </div>
      ) : (
        <Form action={action} className="flex flex-col gap-5">
          <ErrorAlert state={state} />
          <TextField name="email" type="email" label="Work email" autoComplete="username" isRequired />
          <Button type="submit" isPending={pending} className="w-full">
            Send reset link
          </Button>
        </Form>
      )}
      <Link href="/dashboard/sign-in" className={linkClass}>
        Back to sign-in
      </Link>
    </div>
  );
}

export function StaffResetForm() {
  const [state, action, pending] = useActionState(staffResetPasswordAction, idle);
  const params = useSearchParams();
  const token = params.get("token");
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-xl font-semibold text-navy-900">Choose a new password</h1>
      {!token || params.get("error") ? (
        <Alert tone="error">This reset link is invalid or has expired.</Alert>
      ) : state.status === "success" ? (
        <div role="status">
          <Alert tone="success">{state.message}</Alert>
        </div>
      ) : (
        <Form action={action} className="flex flex-col gap-5">
          <ErrorAlert state={state} />
          <input type="hidden" name="token" value={token} />
          <TextField
            name="password"
            type="password"
            label="New password"
            description="At least 10 characters. You will be signed out everywhere else."
            autoComplete="new-password"
            minLength={10}
            maxLength={128}
            isRequired
          />
          <Button type="submit" isPending={pending} className="w-full">
            Save new password
          </Button>
        </Form>
      )}
      <Link href="/dashboard/sign-in" className={linkClass}>
        Back to sign-in
      </Link>
    </div>
  );
}

export function AcceptInvitationForm({ token, email, name }: { token: string; email: string; name: string }) {
  const [state, action, pending] = useActionState(acceptInvitationAction, idle);
  return (
    <Form action={action} className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-semibold text-navy-900">Join the Egypt Nilevia team</h1>
        <p className="mt-2 text-grey-700">
          Create your staff account for <strong className="font-medium text-charcoal-900">{email}</strong>.
          Next, you will set up two-factor authentication.
        </p>
      </div>
      <ErrorAlert state={state} />
      <input type="hidden" name="token" value={token} />
      <TextField
        name="name"
        label="Full name"
        autoComplete="name"
        defaultValue={name}
        minLength={2}
        isRequired
      />
      <TextField
        name="password"
        type="password"
        label="Password"
        description="At least 10 characters."
        autoComplete="new-password"
        minLength={10}
        maxLength={128}
        isRequired
      />
      <Button type="submit" isPending={pending} className="w-full">
        Create account
      </Button>
    </Form>
  );
}

export function TwoFactorSetup() {
  const [begin, beginAction, beginPending] = useActionState(beginTwoFactorAction, idle);
  const [confirm, confirmAction, confirmPending] = useActionState(confirmTwoFactorAction, idle);
  if (begin.status !== "enrol") {
    return (
      <Form action={beginAction} className="flex flex-col gap-5">
        <div>
          <h1 className="text-xl font-semibold text-navy-900">Set up two-factor authentication</h1>
          <p className="mt-2 text-grey-700">
            Every staff account needs an authenticator app (for example Google Authenticator, Microsoft
            Authenticator or 1Password). Confirm your password to begin.
          </p>
        </div>
        <ErrorAlert state={begin} />
        <TextField
          name="password"
          type="password"
          label="Password"
          autoComplete="current-password"
          isRequired
        />
        <Button type="submit" isPending={beginPending} className="w-full">
          Continue
        </Button>
      </Form>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-navy-900">Scan the code</h1>
        <p className="mt-2 text-grey-700">
          Scan this QR code with your authenticator app, then enter the 6-digit code it shows.
        </p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL, not an optimisable asset */}
      <img
        src={begin.qrDataUrl}
        alt="QR code for your authenticator app"
        width={220}
        height={220}
        className="self-center"
      />
      <details className="text-sm text-grey-700">
        <summary className="cursor-pointer font-medium text-navy-900">
          Can&apos;t scan? Enter this key instead
        </summary>
        <code className="mt-2 block rounded-[4px] bg-grey-100 p-3 font-mono break-all">{begin.secret}</code>
      </details>
      <div className="rounded-[6px] border border-warning-600/30 bg-warning-50 p-4">
        <p className="text-sm font-semibold text-warning-600">Save your backup codes</p>
        <p className="mt-1 text-sm text-charcoal-900">
          Each code signs you in once if you lose your phone. Store them somewhere safe; they are shown only
          now.
        </p>
        <ul className="mt-3 grid grid-cols-2 gap-1 font-mono text-sm text-charcoal-900">
          {begin.backupCodes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </div>
      <Form action={confirmAction} className="flex flex-col gap-5">
        <ErrorAlert state={confirm} />
        <TextField
          name="code"
          label="Authentication code"
          inputMode="numeric"
          autoComplete="one-time-code"
          isRequired
        />
        <Button type="submit" isPending={confirmPending} className="w-full">
          Turn on two-factor authentication
        </Button>
      </Form>
    </div>
  );
}
