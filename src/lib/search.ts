import { sql, type AnyColumn } from "drizzle-orm";
import { foldAccents } from "./fold-accents";

// "name contains term", ignoring case and accents. Uses Postgres `unaccent` (migration 0001).
// shortcut: seq scan, fine for a ~5-person team's data; add a trigram index if search ever feels slow.
export function containsFolded(column: AnyColumn, term: string) {
  const escaped = foldAccents(term).replace(/[\\%_]/g, "\\$&");
  return sql`unaccent(lower(${column})) like ${"%" + escaped + "%"}`;
}
