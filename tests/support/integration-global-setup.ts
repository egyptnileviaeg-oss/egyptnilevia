import { execSync } from "node:child_process";
import mariadb from "mariadb";

/**
 * Recreates the disposable integration-test database, applies every migration from zero with
 * `prisma migrate deploy` (proving they apply cleanly) and seeds it.
 * Guard: only a database whose name ends in `_test` on a local/CI host is ever dropped.
 */
export default async function setup() {
  const raw = process.env.TEST_DATABASE_URL ?? "mysql://nilevia:nilevia@localhost:3306/nilevia_test";
  const url = new URL(raw);
  const database = url.pathname.slice(1);
  const localHosts = ["localhost", "127.0.0.1", "db", "mariadb", "mysql"];
  if (!database.endsWith("_test") || !localHosts.includes(url.hostname)) {
    throw new Error(
      `Refusing to recreate "${database}" on "${url.hostname}": only local *_test databases are reset.`,
    );
  }
  const conn = await mariadb.createConnection({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    allowPublicKeyRetrieval: true,
  });
  try {
    await conn.query(`DROP DATABASE IF EXISTS \`${database}\``);
    await conn.query(`CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  } finally {
    await conn.end();
  }
  const env = { ...process.env, DATABASE_URL: raw, PRISMA_HIDE_UPDATE_MESSAGE: "1" };
  execSync("npx prisma migrate deploy", { stdio: "inherit", env });
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env });
}
