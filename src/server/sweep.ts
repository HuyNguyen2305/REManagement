"use server";

import { db } from "@/db";
import { deleteObjects } from "@/lib/storage";
import { requireAdmin } from "@/server/access";
import { purge, type SweepCounts } from "@/server/sweep-core";

export type SweepResult = SweepCounts & { applied: boolean };

class DryRun extends Error {}

// Admin only. Deletes for good what nobody can reach any more: things in the trash for over 30 days (with their files in
// Storage), and boosts and bookmarks whose item is gone. apply=false runs the same deletes and rolls them back, so the dry
// run and the real run can't disagree. Stray Storage files that no row points to are not looked for (that needs a
// bucket listing).
export async function runSweep(apply: boolean): Promise<SweepResult> {
  await requireAdmin();
  let done: Awaited<ReturnType<typeof purge>> | undefined;
  try {
    await db.transaction(async (tx) => {
      done = await purge(tx);
      if (!apply) throw new DryRun();
    });
  } catch (e) {
    if (!(e instanceof DryRun)) throw e;
  }
  // After the commit: a Storage failure leaves stray files, never a half-swept database.
  if (apply) await deleteObjects([...new Set(done!.keys)]);
  return { ...done!.counts, applied: apply };
}
