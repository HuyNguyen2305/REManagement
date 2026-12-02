import "server-only";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createClient } from "@/lib/supabase/server";

// The signed-in app user. Creates the users row on first sign-in; deactivated users are sent back to /sign-in.
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  // The token is checked locally; the proxy already refreshed it. Deactivation is checked below, from our own table, on every request.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub || !claims.email) redirect("/sign-in");
  const authUser = { id: claims.sub, email: String(claims.email) };

  const findUser = () =>
    db.query.users.findFirst({ where: eq(users.id, authUser.id) });
  let current = await findUser();
  if (!current) {
    await db
      .insert(users)
      .values({
        id: authUser.id,
        email: authUser.email.toLowerCase(),
        name: authUser.email.split("@")[0],
      })
      // Only an id clash (a parallel first request) is expected; an email clash should fail loudly.
      .onConflictDoNothing({ target: users.id });
    current = await findUser();
  }
  if (!current || current.deactivatedAt) {
    await supabase.auth.signOut();
    redirect("/sign-in?error=deactivated");
  }
  return current;
});
