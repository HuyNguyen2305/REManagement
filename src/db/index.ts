import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Reuse one pool across dev hot reloads so Supabase doesn't run out of connections.
const globalForDb = globalThis as { pg?: postgres.Sql };
// prepare: false is required by Supabase's transaction pooler. max_pipeline: 1 too: with the default, a connection that gets
// a second query while one is running hangs through the pooler, so any page with more queries than connections never loads.
const client =
  globalForDb.pg ??
  postgres(process.env.DATABASE_URL!, { prepare: false, max_pipeline: 1 });
if (process.env.NODE_ENV !== "production") globalForDb.pg = client;

export const db = drizzle(client, { schema });
