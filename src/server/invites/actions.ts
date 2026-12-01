"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { invites, memberships, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import {
  hashToken,
  INVITE_PROBLEMS,
  inviteExpiry,
  inviteProblem,
  newToken,
  parseEmail,
  parsePassword,
  PASSWORD_HINT,
} from "@/lib/invite";
import { siteUrl } from "@/lib/site-url";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requireMember } from "@/server/access";
import { logActivity } from "@/server/activity";

export type InviteState = { error?: string; link?: string; email?: string };

// Any member (or Admin) can invite. The link is shown once for the inviter to copy; no email is sent.
export async function createInvite(
  projectId: string,
  _prev: InviteState,
  formData: FormData,
): Promise<InviteState> {
  const { user, project } = await requireMember(projectId);
  const email = parseEmail(formData.get("email"));
  if (!email) return { error: "Enter a valid email address." };

  const existing = await db.query.users.findFirst({
    where: eq(users.email, email),
  });
  if (existing?.deactivatedAt)
    return { error: "That account is deactivated. Ask an Admin." };
  if (existing) {
    const member = await db.query.memberships.findFirst({
      where: and(
        eq(memberships.projectId, projectId),
        eq(memberships.userId, existing.id),
      ),
    });
    if (member) return { error: "They're already a member." };
  }

  const token = newToken();
  await db.transaction(async (tx) => {
    // One open invite per email and project: a second click replaces the first link.
    await tx
      .delete(invites)
      .where(
        and(
          eq(invites.projectId, projectId),
          eq(invites.email, email),
          isNull(invites.acceptedAt),
        ),
      );
    await tx.insert(invites).values({
      projectId,
      email,
      tokenHash: hashToken(token),
      invitedById: user.id,
      expiresAt: inviteExpiry(),
    });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "invited",
      subjectType: "project",
      subjectId: projectId,
      summary: `invited ${email} to ${project.name}`,
    });
  });
  revalidatePath(`/projects/${projectId}`);
  return { link: `${siteUrl()}/invite/${token}`, email };
}

export type AcceptState = { error?: string };

// Public: the link itself is the proof. Signed in as the invited email -> join and go to the project.
// Not signed in -> the invitee picks a password, we create the account, sign them in, then join.
export async function acceptInvite(
  token: string,
  _prev: AcceptState,
  formData: FormData,
): Promise<AcceptState> {
  const invite = await db.query.invites.findFirst({
    where: eq(invites.tokenHash, hashToken(token)),
  });
  if (!invite) return { error: INVITE_PROBLEMS.invalid };
  const problem = inviteProblem(invite);
  if (problem) return { error: INVITE_PROBLEMS[problem] };

  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  let userId: string;
  if (authUser) {
    if (authUser.email?.toLowerCase() !== invite.email)
      return {
        error: `You're signed in as ${authUser.email}, but this invite is for ${invite.email}. Sign out and open the link again.`,
      };
    userId = (await getCurrentUser()).id; // also creates the users row and blocks deactivated accounts
  } else {
    const existing = await db.query.users.findFirst({
      where: eq(users.email, invite.email),
    });
    if (existing?.deactivatedAt)
      return { error: "That account is deactivated. Ask an Admin." };
    // An existing account has to prove itself with its password first; the link alone can't.
    if (existing)
      return {
        error:
          "You already have an account. Sign in, then open this link again.",
      };
    const password = parsePassword(formData.get("password"));
    if (!password) return { error: `Choose a password. ${PASSWORD_HINT}` };
    const { data, error } = await createAdminClient().auth.admin.createUser({
      email: invite.email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) {
      console.error("createUser failed", error?.code, error?.message);
      // shortcut: an auth account that never signed in has no users row and can't be found cheaply; upgrade if it ever happens.
      return {
        error:
          error?.code === "email_exists"
            ? "This email already has an account. Sign in once, then open the invite again."
            : "Couldn't set up your account. Try again in a minute.",
      };
    }
    userId = data.user.id;
    await db
      .insert(users)
      .values({
        id: userId,
        email: invite.email,
        name: invite.email.split("@")[0],
      })
      .onConflictDoNothing({ target: users.id });
  }

  // Sign in BEFORE spending the invite, so a failure leaves the link usable.
  if (!authUser) {
    const { error } = await supabase.auth.signInWithPassword({
      email: invite.email,
      password: parsePassword(formData.get("password"))!,
    });
    if (error) {
      console.error("sign-in after invite failed", error.code, error.message);
      return { error: "Account created. Sign in to continue." };
    }
  }

  const joined = await db.transaction(async (tx) => {
    // Claim the invite first so two clicks can't both use it.
    const [claimed] = await tx
      .update(invites)
      .set({ acceptedAt: new Date() })
      .where(and(eq(invites.id, invite.id), isNull(invites.acceptedAt)))
      .returning({ id: invites.id });
    if (!claimed) return false;
    await tx
      .insert(memberships)
      .values({ projectId: invite.projectId, userId })
      .onConflictDoNothing();
    await logActivity(tx, {
      projectId: invite.projectId,
      actorId: userId,
      verb: "joined",
      subjectType: "project",
      subjectId: invite.projectId,
      summary: "joined the project",
    });
    return true;
  });
  if (!joined) return { error: INVITE_PROBLEMS.used };

  redirect(`/projects/${invite.projectId}`);
}
