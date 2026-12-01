import "server-only";
import type { Messages } from "@/i18n/messages/en";

export type AuthErrorKey = keyof Messages["auth"]["errors"];

/** Maps Better Auth / app error codes to user-facing message keys. Unknown errors become "generic". */
export function authErrorKey(error: unknown): AuthErrorKey {
  const e = error as {
    statusCode?: number;
    status?: number | string;
    body?: { code?: string };
    code?: string;
  };
  const code = e?.body?.code ?? e?.code ?? "";
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_EMAIL":
    case "INVALID_PASSWORD":
    case "CREDENTIAL_ACCOUNT_NOT_FOUND":
    case "USER_NOT_FOUND":
      return code === "INVALID_EMAIL" ? "invalidEmail" : "invalidCredentials";
    case "EMAIL_NOT_VERIFIED":
      return "emailNotVerified";
    case "ACCOUNT_LOCKED":
    case "TOO_MANY_REQUESTS":
      return "tooManyAttempts";
    case "ACCOUNT_UNAVAILABLE":
      return "accountUnavailable";
    case "PASSWORD_COMPROMISED":
      return "weakPassword";
    case "PASSWORD_TOO_SHORT":
      return "passwordTooShort";
  }
  if (e?.statusCode === 429 || e?.status === 429 || e?.status === "TOO_MANY_REQUESTS")
    return "tooManyAttempts";
  if (e?.statusCode === 401) return "invalidCredentials";
  return "generic";
}
