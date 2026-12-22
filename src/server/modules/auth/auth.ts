import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { haveIBeenPwned } from "better-auth/plugins/haveibeenpwned";
import { twoFactor } from "better-auth/plugins/two-factor";
import { isLocale } from "@/i18n/config";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { queueEmail } from "@/server/modules/email/outbox";
import { renderResetPassword, renderStaffReset, renderVerifyEmail } from "@/server/modules/email/templates";
import { clientIp, normalizeEmail, RESOLVED_IP_HEADER, userAgent } from "@/server/modules/security/request";

/** Staff sessions have a 12-hour absolute lifetime (SECURITY.md §2); checked again on every staff request. */
export const STAFF_SESSION_SECONDS = 12 * 60 * 60;
const CUSTOMER_SESSION_SECONDS = 30 * 24 * 60 * 60;
/** Account lockout: this many failed sign-ins for one email within the window blocks further attempts. */
export const LOCKOUT = { failures: 10, windowMinutes: 15 } as const;

type AuthUser = { id: string; email: string; kind?: unknown; preferredLocale?: unknown };

function createAuth() {
  const e = env();
  return betterAuth({
    appName: "Egypt Nilevia",
    baseURL: e.APP_URL,
    secret: e.BETTER_AUTH_SECRET,
    database: prismaAdapter(db, { provider: "mysql" }),
    trustedOrigins: [e.APP_URL],
    user: {
      additionalFields: {
        // input:false — public sign-up can never choose its own kind or status.
        kind: { type: "string", required: false, defaultValue: "CUSTOMER", input: false },
        status: { type: "string", required: false, defaultValue: "ACTIVE", input: false },
        preferredLocale: { type: "string", required: false, defaultValue: "en", input: true },
      },
    },
    session: {
      expiresIn: CUSTOMER_SESSION_SECONDS,
      // Fixed lifetimes: no sliding refresh, so the 12-hour staff cap set at creation is enforced by the database.
      disableSessionRefresh: true,
      freshAge: 10 * 60, // sensitive actions need a sign-in within the last 10 minutes
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      autoSignIn: false,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 60 * 60,
      sendResetPassword: async ({ user, url }) => {
        const u = user as AuthUser;
        const mail =
          u.kind === "STAFF" ? renderStaffReset(url) : renderResetPassword(String(u.preferredLocale), url);
        await queueEmail({ to: u.email, templateKey: "auth.reset_password", ...mail });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      expiresIn: 24 * 60 * 60,
      sendVerificationEmail: async ({ user, url }) => {
        const u = user as AuthUser;
        const mail = renderVerifyEmail(String(u.preferredLocale), url);
        await queueEmail({ to: u.email, templateKey: "auth.verify_email", ...mail });
      },
    },
    rateLimit: {
      // Applies to direct calls on /api/auth/*. Server actions add their own limits (security/rate-limit.ts).
      enabled: e.NODE_ENV !== "test",
      storage: "database",
      modelName: "rateLimit",
      window: 60,
      max: 60,
      customRules: {
        "/sign-in/email": { window: 300, max: 8 },
        "/sign-up/email": { window: 3600, max: 5 },
        "/request-password-reset": { window: 3600, max: 5 },
        "/two-factor/*": { window: 300, max: 8 },
      },
    },
    advanced: {
      useSecureCookies: e.APP_URL.startsWith("https://"),
      cookiePrefix: "nlv",
      ipAddress: { ipAddressHeaders: [RESOLVED_IP_HEADER, e.CLIENT_IP_HEADER, "x-real-ip"] },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const preferredLocale = isLocale(String(user.preferredLocale)) ? user.preferredLocale : "en";
            return { data: { ...user, email: normalizeEmail(user.email), preferredLocale } };
          },
          after: async (user) => {
            if ((user as AuthUser).kind !== "STAFF") {
              await db.customerProfile.upsert({
                where: { userId: user.id },
                create: { userId: user.id },
                update: {},
              });
            }
          },
        },
      },
      session: {
        create: {
          // Suspended or deleted accounts can never get a session; staff sessions are capped at 12 hours.
          before: async (session) => {
            const user = await db.user.findUnique({
              where: { id: session.userId },
              select: { status: true, deletedAt: true, kind: true },
            });
            if (!user || user.deletedAt || user.status !== "ACTIVE") {
              throw new APIError("FORBIDDEN", {
                message: "Account unavailable",
                code: "ACCOUNT_UNAVAILABLE",
              });
            }
            if (user.kind === "STAFF") {
              return { data: { ...session, expiresAt: new Date(Date.now() + STAFF_SESSION_SECONDS * 1000) } };
            }
          },
        },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-in/email") return;
        const email = typeof ctx.body?.email === "string" ? normalizeEmail(ctx.body.email) : "";
        if (!email) return;
        const since = new Date(Date.now() - LOCKOUT.windowMinutes * 60 * 1000);
        const failures = await db.loginEvent.count({ where: { email, success: false, at: { gte: since } } });
        if (failures >= LOCKOUT.failures) {
          throw new APIError("TOO_MANY_REQUESTS", { message: "Too many attempts", code: "ACCOUNT_LOCKED" });
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        // Login history (LoginEvent) for every email/password and second-factor attempt.
        const signIn = ctx.path === "/sign-in/email";
        const secondFactor = ctx.path.startsWith("/two-factor/verify-");
        if (!signIn && !secondFactor) return;
        const returned = ctx.context.returned as { code?: string; body?: { code?: string } } | undefined;
        const newSession = ctx.context.newSession;
        const twoFactorPending =
          signIn && !!returned && typeof returned === "object" && "twoFactorRedirect" in returned;
        const failed = returned instanceof Error || (!newSession && !twoFactorPending);
        const headers = ctx.request?.headers ?? ctx.headers ?? new Headers();
        const email =
          newSession?.user.email ??
          (typeof ctx.body?.email === "string" ? normalizeEmail(ctx.body.email) : "");
        if (!email && !failed) return;
        await db.loginEvent.create({
          data: {
            userId: newSession?.user.id ?? null,
            email: email || "(two-factor)",
            success: !failed,
            reason: failed
              ? (returned?.body?.code ?? returned?.code ?? "FAILED").slice(0, 64)
              : twoFactorPending
                ? "TWO_FACTOR_REQUIRED"
                : secondFactor
                  ? "TWO_FACTOR_OK"
                  : null,
            ipAddress: headers ? clientIp(headers) : null,
            userAgent: headers ? userAgent(headers) : null,
          },
        });
      }),
    },
    plugins: [
      twoFactor({
        issuer: "Egypt Nilevia",
        totpOptions: { digits: 6, period: 30 },
        backupCodeOptions: { amount: 10, length: 10 },
        twoFactorCookieMaxAge: 10 * 60,
        trustDeviceMaxAge: 0, // staff must enter a code at every sign-in
        accountLockout: { enabled: true, maxFailedAttempts: 10, durationSeconds: 15 * 60 },
      }),
      ...(e.AUTH_CHECK_BREACHED_PASSWORDS ? [haveIBeenPwned()] : []),
      nextCookies(), // must stay last
    ],
  });
}

type Auth = ReturnType<typeof createAuth>;
const globalForAuth = globalThis as unknown as { __nileviaAuth?: Auth };

/** Lazily created so `next build` does not need secrets or a database. */
export function getAuth(): Auth {
  globalForAuth.__nileviaAuth ??= createAuth();
  return globalForAuth.__nileviaAuth;
}
