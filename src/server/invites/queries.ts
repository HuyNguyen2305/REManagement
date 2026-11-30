import "server-only";
import { and, asc, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { invites, projects } from "@/db/schema";
import { hashToken, inviteProblem } from "@/lib/invite";

// Call only after requireMember(projectId).
export function listPendingInvites(projectId: string) {
  return db
    .select({
      id: invites.id,
      email: invites.email,
      expiresAt: invites.expiresAt,
    })
    .from(invites)
    .where(
      and(
        eq(invites.projectId, projectId),
        isNull(invites.acceptedAt),
        gt(invites.expiresAt, new Date()),
      ),
    )
    .orderBy(asc(invites.createdAt));
}

// For the public accept page: just enough to say what the invite is for.
export async function getInvitePreview(token: string) {
  const row = await db
    .select({
      email: invites.email,
      acceptedAt: invites.acceptedAt,
      expiresAt: invites.expiresAt,
      projectName: projects.name,
    })
    .from(invites)
    .innerJoin(projects, eq(projects.id, invites.projectId))
    .where(eq(invites.tokenHash, hashToken(token)))
    .then((r) => r[0]);
  if (!row) return null;
  return { ...row, problem: inviteProblem(row) };
}
