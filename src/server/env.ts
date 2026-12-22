import "server-only";
import { z } from "zod";

/**
 * Server environment, validated on first use. Never import this from client code.
 * Values documented in `.env.example`.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.url().default("http://localhost:3000"),
  DATABASE_URL: z
    .string()
    .regex(/^(mysql|mariadb):\/\//, "DATABASE_URL must be a mysql:// or mariadb:// URL"),
  DATABASE_CONNECTION_LIMIT: z.coerce.number().int().min(1).max(50).default(5),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  SMTP_HOST: z.string().default("localhost"),
  SMTP_PORT: z.coerce.number().int().default(1025),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_SECURE: z.stringbool().default(false),
  EMAIL_FROM: z.string().default("Egypt Nilevia <no-reply@egyptnilevia.com>"),
  NEWSLETTER_REPLY_TO: z.string().optional(),
  /** "smtp" sends real mail; "memory" keeps messages in-process (integration tests). */
  EMAIL_TRANSPORT: z.enum(["smtp", "memory"]).default("smtp"),
  /** Secret for cron endpoints (Hostinger cron calls them with `Authorization: Bearer <secret>`). */
  CRON_SECRET: z.string().min(24).optional(),
  /** Check new passwords against Have I Been Pwned (k-anonymity; only a 5-char hash prefix leaves the server). */
  AUTH_CHECK_BREACHED_PASSWORDS: z.stringbool().default(true),
  /** Proxy header that carries the client IP (Hostinger / Cloudflare). */
  CLIENT_IP_HEADER: z.string().default("x-forwarded-for"),
  /**
   * How many of our own proxies add an address to CLIENT_IP_HEADER (1 = the web server only, 2 = a CDN in
   * front of it). Set it so visitors cannot get around rate limits by sending a made-up address.
   */
  TRUSTED_PROXY_HOPS: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(1).max(5).optional()),
  /** Folder for uploaded media on the server's disk (Hostinger: a folder outside the app, kept between deploys). */
  MEDIA_ROOT: z.string().default("storage/media"),
  /** Largest accepted upload, in megabytes. */
  MEDIA_MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(100).default(15),
  /** Largest accepted video upload, in megabytes. */
  MEDIA_MAX_VIDEO_MB: z.coerce.number().int().min(1).max(500).default(100),
  /** PayPal REST app (Orders v2). Online payment stays off until both are set (D-053). */
  PAYPAL_CLIENT_ID: z.string().min(10).optional(),
  PAYPAL_CLIENT_SECRET: z.string().min(10).optional(),
  /** Webhook id from the PayPal app; webhooks are rejected while it is missing. */
  PAYPAL_WEBHOOK_ID: z.string().min(5).optional(),
  PAYPAL_ENV: z.enum(["sandbox", "live"]).default("sandbox"),
  /** Cloudflare Turnstile on sign-in forms; both keys must be set to turn it on. */
  TURNSTILE_SECRET_KEY: z.string().optional(),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().optional(),
  /** Key for integration secrets saved in the dashboard (D-062). Falls back to BETTER_AUTH_SECRET. */
  INTEGRATIONS_SECRET: z.string().min(32).optional(),
  /** DeepL key for "Translate into All Languages" in the dashboard; off while missing. Free keys end in ":fx". */
  DEEPL_API_KEY: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().min(20).optional()),
  /** Largest payment proof (photo or PDF of a transfer receipt), in megabytes. */
  PAYMENT_PROOF_MAX_MB: z.coerce.number().int().min(1).max(9).default(8),
});

export type Env = z.infer<typeof schema>;
let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
      throw new Error(`Invalid server environment: ${issues}`);
    }
    cached = parsed.data;
  }
  return cached;
}
