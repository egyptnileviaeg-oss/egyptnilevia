import { beforeEach, describe, expect, it, vi } from "vitest";

// Production default (D-050 staging): the Have I Been Pwned plugin is on. It wraps Better Auth's
// password hasher, so accepting an invitation must not go through that wrapper outside a request.
vi.hoisted(() => {
  process.env.AUTH_CHECK_BREACHED_PASSWORDS = "true";
});
vi.mock("better-auth/plugins/haveibeenpwned", async (importOriginal) => ({
  ...(await importOriginal<typeof import("better-auth/plugins/haveibeenpwned")>()),
  isPasswordCompromised: vi.fn(async () => false),
}));

import { db } from "@/server/db";
import { SUPER_ADMIN_ROLE_KEY } from "@/server/modules/rbac/permissions";
import { acceptInvitation, createSuperAdminInvitation } from "@/server/modules/staff/staff-service";
import { PASSWORD, resetDatabaseRows, signIn, uniqueEmail } from "../support/auth-helpers";

describe("accepting an invitation with the breached-password check on", () => {
  beforeEach(resetDatabaseRows);

  it("creates the first Super Administrator, who can then sign in", async () => {
    const email = uniqueEmail("owner");
    const { url } = await createSuperAdminInvitation(email);
    const token = url.split("/").pop()!;

    const { userId } = await acceptInvitation({ token, name: "Site Owner", password: PASSWORD });

    const roles = await db.staffRole.findMany({ where: { staffId: userId }, include: { role: true } });
    expect(roles.map((r) => r.role.key)).toEqual([SUPER_ADMIN_ROLE_KEY]);
    expect((await signIn(email)).res.status).toBe(200);
  });
});
