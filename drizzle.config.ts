import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "drizzle-kit";

// .env.local wins over everything, as in Next.js. drizzle-kit loads a plain .env first, and a blank value there used to hide the real one.
try {
  Object.assign(process.env, parseEnv(readFileSync(".env.local", "utf8")));
} catch {
  // No .env.local: rely on variables already in the environment (CI).
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
