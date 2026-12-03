import { existsSync, readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";

// Read .env.local directly: a blank .env would otherwise win.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
vi.mock("server-only", () => ({}));

// The project home runs 25+ queries at once. With the driver's default pipelining, Supabase's pooler never answers a second query sent
// down a busy connection, so the page hangs for good. src/db/index.ts sets max_pipeline: 1; this fails (by timeout) if that goes away.
test.skipIf(!process.env.DATABASE_URL)(
  "more queries than connections at once all finish",
  async () => {
    const { db } = await import("@/db");
    const { sql } = await import("drizzle-orm");
    const rows = await Promise.all(
      Array.from({ length: 30 }, (_, i) =>
        db.execute(sql`select ${i}::int as n`),
      ),
    );
    expect(rows).toHaveLength(30);
  },
  15000,
);
