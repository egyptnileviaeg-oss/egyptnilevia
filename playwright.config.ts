import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);

/**
 * E2E runs against a production build (`npm run build:preview`) so it tests what ships.
 * The design-system preview is enabled only for this build.
 */
export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/support/e2e-global-setup.ts",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    // Statistics declined, so the cookie banner does not cover the pages (analytics.spec.ts starts without an answer).
    storageState: {
      cookies: [],
      origins: [
        {
          origin: `http://localhost:${PORT}`,
          localStorage: [{ name: "nilevia.consent.v2", value: '{"statistics":false,"marketing":false}' }],
        },
      ],
    },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
    // Account tests need the database and Mailpit (docker compose); links in emails must point here.
    env: { ENABLE_DESIGN_PREVIEW: "true", APP_URL: `http://localhost:${PORT}` },
  },
});
