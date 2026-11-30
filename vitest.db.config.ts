import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Tests that run against the real test database (npm run test:db). Needs DATABASE_URL in .env.local; skipped without it.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["tests/integration/**/*.test.ts"], testTimeout: 30000 },
});
