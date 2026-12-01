import "dotenv/config";
import { defineConfig } from "prisma/config";

// DATABASE_URL is required for migrate/seed; `prisma generate` works without it (postinstall, CI, Vercel previews).
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: {
    url: process.env.DATABASE_URL ?? "mysql://placeholder@localhost:3306/placeholder",
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
