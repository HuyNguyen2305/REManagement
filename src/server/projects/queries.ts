import "server-only";
import { cache } from "react";
import {
  and,
  asc,
  desc,
  eq,
  exists,
  inArray,
  isNull,
  lte,
  not,
  sql,
} from "drizzle-orm";
import { db } from "@/db";
import {
  activity,
  memberships,
  projectTools,
  projects,
  users,
} from "@/db/schema";
import type { ToolKind } from "@/lib/tools";

type Viewer = Pick<typeof users.$inferSelect, "id" | "role">;

export const memberOf = (viewer: Viewer) =>
  exists(
    db
      .select()
      .from(memberships)
      .where(
        and(
          eq(memberships.projectId, projects.id),
          eq(memberships.userId, viewer.id),
        ),
      ),
  );

// Admins get every open project; members only the ones they belong to. Newest first.
export const listProjects = cache(async function listProjects(viewer: Viewer) {
  const isMember = memberOf(viewer);
  return db
    .select({
      id: projects.id,
      name: projects.name,
      description: projects.description,
    })
    .from(projects)
    .where(
      and(
        isNull(projects.archivedAt),
        viewer.role === "admin" ? undefined : isMember,
      ),
    )
    .orderBy(desc(projects.createdAt));
});

// Call only after requireMember(projectId).
export function listMembers(projectId: string) {
  return db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.projectId, projectId))
    .orderBy(asc(users.name));
}

// Members of several projects at once (project cards show avatars). Call only for projects the viewer can see.
export async function listMembersByProject(projectIds: string[]) {
  const byProject = new Map<string, { id: string; name: string }[]>();
  if (!projectIds.length) return byProject;
  const rows = await db
    .select({
      projectId: memberships.projectId,
      id: users.id,
      name: users.name,
    })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(inArray(memberships.projectId, projectIds))
    .orderBy(asc(memberships.joinedAt));
  for (const r of rows)
    byProject.set(r.projectId, [
      ...(byProject.get(r.projectId) ?? []),
      { id: r.id, name: r.name },
    ]);
  return byProject;
}

// Newest Activity rows. With projectId: call only after requireMember. Without: every project the viewer can see.
export function listActivity(
  viewer: Viewer,
  { projectId, limit = 10 }: { projectId?: string; limit?: number } = {},
) {
  return db
    .select({
      id: activity.id,
      summary: activity.summary,
      verb: activity.verb,
      createdAt: activity.createdAt,
      actorId: users.id,
      actorName: users.name,
      projectId: projects.id,
      projectName: projects.name,
    })
    .from(activity)
    .innerJoin(users, eq(users.id, activity.actorId))
    .innerJoin(projects, eq(projects.id, activity.projectId))
    .where(
      and(
        // Rows from before moving a tool stopped being logged stay in the table but are not shown.
        not(and(eq(activity.verb, "moved"), eq(activity.subjectType, "tool"))!),
        lte(activity.createdAt, sql`now()`), // a scheduled post's row waits for its time
        projectId
          ? eq(activity.projectId, projectId)
          : and(
              isNull(projects.archivedAt),
              viewer.role === "admin" ? undefined : memberOf(viewer),
            ),
      ),
    )
    .orderBy(desc(activity.createdAt))
    .limit(limit);
}

// Every tool of a project in home-screen order (a removed one carries removedAt). Call only after requireMember.
export async function listTools(projectId: string) {
  const rows = await db
    .select({
      id: projectTools.id,
      kind: projectTools.kind,
      name: projectTools.name,
      view: projectTools.view,
      removedAt: projectTools.removedAt,
    })
    .from(projectTools)
    .where(eq(projectTools.projectId, projectId))
    .orderBy(asc(projectTools.position), asc(projectTools.createdAt));
  return rows.map((r) => ({ ...r, kind: r.kind as ToolKind }));
}
