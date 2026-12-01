import "dotenv/config";
import { execFileSync } from "node:child_process";
import mariadb from "mariadb";

/**
 * E2E runs against the local development database. Rate-limit buckets from earlier runs are cleared
 * first, so repeated runs from the same address do not hit the per-hour limits of forms and sign-in.
 * Booking test products are then created (see `e2e-booking-fixtures.ts`).
 * Guard: only a database on a local host is touched.
 */
export default async function setup() {
  const raw = process.env.DATABASE_URL;
  if (!raw) return;
  const url = new URL(raw);
  if (!["localhost", "127.0.0.1", "db", "mariadb", "mysql"].includes(url.hostname)) return;
  const conn = await mariadb.createConnection({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.slice(1),
    allowPublicKeyRetrieval: true,
  });
  try {
    await conn.query("DELETE FROM rate_limit_bucket");
  } finally {
    await conn.end();
  }
  // Booking test products and one waiting request (tests/e2e/booking.spec.ts, staff.spec.ts).
  execFileSync("npx", ["tsx", "--conditions=react-server", "tests/support/e2e-booking-fixtures.ts"], {
    stdio: "inherit",
  });
}
