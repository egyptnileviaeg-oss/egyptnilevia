// Clears the one known failed migration (translation_sync, 2026-12-14) so `prisma migrate deploy` can apply it
// again (it is idempotent). Does nothing when that migration did not fail. Safe to remove once live has run it.
import { execSync } from "node:child_process";

try {
  execSync("npx prisma migrate resolve --rolled-back 20261214130000_translation_sync", { stdio: "pipe" });
  console.log("clear-failed-migration: 20261214130000_translation_sync marked as rolled back, it will run again.");
} catch {
  console.log("clear-failed-migration: nothing to clear.");
}
