/**
 * First Super Administrator on a host without a shell (Hostinger web apps run npm only during the build).
 *
 * Runs in `npm run build:hostinger`. When BOOTSTRAP_SUPER_ADMIN_EMAIL is set and nobody holds the
 * Super Administrator role yet, it creates a single-use invitation (valid 72 hours), queues the
 * invitation email and prints the link in the build log, which only the hosting account can read.
 * Once a Super Administrator exists it does nothing, so the variable can stay set or be removed.
 */
import { config } from "dotenv";
import { db } from "@/server/db";
import { SUPER_ADMIN_ROLE_KEY } from "@/server/modules/rbac/permissions";
import { createSuperAdminInvitation, INVITATION_HOURS } from "@/server/modules/staff/staff-service";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const email = process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL?.trim();
  if (!email) {
    console.log("bootstrap-super-admin: BOOTSTRAP_SUPER_ADMIN_EMAIL is not set, skipped.");
    return;
  }
  const existing = await db.staffRole.count({ where: { role: { key: SUPER_ADMIN_ROLE_KEY } } });
  if (existing > 0) {
    console.log("bootstrap-super-admin: a Super Administrator already exists, nothing to do.");
    return;
  }
  const { url } = await createSuperAdminInvitation(email);
  console.log(
    `bootstrap-super-admin: invitation for ${email} (valid ${INVITATION_HOURS} hours, single use).\n` +
      `It is also emailed once email is configured. Open:\n\n  ${url}\n`,
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect().catch(() => undefined));
