import "server-only";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { memberships, projects } from "@/db/schema";
import type { ToolKind } from "@/lib/tools";
import { findTool } from "@/server/tool-lookup";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/uuid";

// Gate for everything inside a project. Admins see all projects; others must be members.
// Anything else is "Not found", so people can't tell which projects exist.
export async function requireMember(projectId: string) {
  const user = await getCurrentUser();
  if (!isUuid(projectId)) notFound(); // a malformed id would make Postgres throw

  const project = await db.query.projects.findFirst({
    where: eq(projects.id, projectId),
  });
  if (!project) notFound();

  if (user.role !== "admin") {
    const membership = await db.query.memberships.findFirst({
      where: and(
        eq(memberships.projectId, projectId),
        eq(memberships.userId, user.id),
      ),
    });
    if (!membership) notFound();
  }
  return { user, project };
}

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
  const { user, project } = await requireMember(projectId);
  const tool = await findTool(project.id, toolId, kind);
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
