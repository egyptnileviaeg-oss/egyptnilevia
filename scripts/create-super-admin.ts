/**
 * Creates a one-time invitation for the first super admin and prints the link.
 *
 *   npm run staff:create-super-admin -- --email owner@egyptnilevia.com
 *
 * The person opens the link, chooses a name and password, then must set up two-factor
 * authentication at first sign-in. The link expires after 72 hours and works once.
 */
import { config } from "dotenv";
import { createSuperAdminInvitation, INVITATION_HOURS } from "@/server/modules/staff/staff-service";
import { db } from "@/server/db";

// Same order as Next.js: .env.local wins over .env.
config({ path: [".env.local", ".env"], quiet: true });

function argValue(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  if (i !== -1) return process.argv[i + 1];
  const inline = process.argv.find((a) => a.startsWith(`${flag}=`));
  return inline?.slice(flag.length + 1);
}

async function main() {
  const email = argValue("--email");
  if (!email) {
    console.error("Usage: npm run staff:create-super-admin -- --email you@example.com");
    process.exit(1);
  }
  const { url } = await createSuperAdminInvitation(email);
  console.log(
    `Super admin invitation for ${email} (valid ${INVITATION_HOURS} hours, single use):\n\n  ${url}\n`,
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect().catch(() => undefined));
