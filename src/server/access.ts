import "server-only";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { memberships, projects } from "@/db/schema";
import type { ToolKind } from "@/lib/tools";
import { findTool } from "@/server/tool-lookup";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/uuid";

// Gate for everything inside a project. Admins see all projects; others must be members.
// Anything else is "Not found", so people can't tell which projects exist.
// One query for the project and this person's membership; cached per request, so a layout, a page and a gate asking again cost nothing.
export const requireMember = cache(async (projectId: string) => {
  const user = await getCurrentUser();
  if (!isUuid(projectId)) notFound(); // a malformed id would make Postgres throw

  const [row] = await db
    .select({ project: projects, member: memberships.userId })
    .from(projects)
    .leftJoin(
      memberships,
      and(
        eq(memberships.projectId, projects.id),
        eq(memberships.userId, user.id),
      ),
    )
    .where(eq(projects.id, projectId));
  if (!row || (user.role !== "admin" && !row.member)) notFound();
  return { user, project: row.project };
});

// Gate for Admin-only pages and actions; anyone else gets "Not found".
export async function requireAdmin() {
  const user = await getCurrentUser();
  if (user.role !== "admin") notFound();
  return user;
}

export async function requireTool(
  projectId: string,
  toolId: string,
  kind: ToolKind,
) {
  // Both lookups at once: one round trip less on every tool page. Either failing is "Not found".
  const [{ user, project }, tool] = await Promise.all([
    requireMember(projectId),
    findTool(projectId, toolId, kind),
  ]);
  if (!tool) notFound();
  return { user, project, tool };
}

// For actions: a member, and the tool is there. Returns null when it is not, so the action can answer with its own message.
export async function toolGate(
  projectId: string,
  toolId: string,
  kind: ToolKind,
) {
  const { user } = await requireMember(projectId);
  const tool = await findTool(projectId, toolId, kind);
  return tool ? { user, tool } : null;
}
