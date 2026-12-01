import "server-only";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "./env";

/**
 * Single Prisma client per process (D-027: MySQL/MariaDB through the MariaDB driver adapter).
 * Only server modules import this; UI code goes through `src/server/modules/*` (lint-enforced).
 */
function createClient() {
  const { DATABASE_URL, DATABASE_CONNECTION_LIMIT } = env();
  const url = new URL(DATABASE_URL.replace(/^mysql:/, "mariadb:"));
  const adapter = new PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ""),
    connectionLimit: DATABASE_CONNECTION_LIMIT,
    // Hostinger's MySQL uses caching_sha2_password; allow the RSA key exchange over the local network only.
    allowPublicKeyRetrieval: url.searchParams.get("allowPublicKeyRetrieval") === "true",
    ssl: url.searchParams.get("ssl") === "true" ? { rejectUnauthorized: true } : undefined,
    // Pin the session to the tables' collation on every new connection. MariaDB 11.x maps utf8mb4 to
    // utf8mb4_uca1400_ai_ci by default, so a session whose client and connection collations disagree
    // (as on Hostinger) fails every LIKE (startsWith, contains) with error 1267, "Illegal mix of collations".
    initSql: "SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci",
  });
  return new PrismaClient({ adapter });
}

type Client = ReturnType<typeof createClient>;
const globalForDb = globalThis as unknown as { __nileviaDb?: Client };

/** Created on first use, so `next build` never needs a database connection. */
function client(): Client {
  globalForDb.__nileviaDb ??= createClient();
  return globalForDb.__nileviaDb;
}

export const db = new Proxy({} as Client, {
  get(_target, prop) {
    const c = client();
    const value = Reflect.get(c, prop, c);
    return typeof value === "function" ? value.bind(c) : value;
  },
});

export type Db = Client;
export type Tx = Parameters<Parameters<Db["$transaction"]>[0]>[0];
