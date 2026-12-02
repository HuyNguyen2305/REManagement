import "server-only";
import { and, eq, isNull, sql, type AnyColumn } from "drizzle-orm";
import { db } from "@/db";
import { projectTools } from "@/db/schema";
import type { ToolKind } from "@/lib/tools";
import { isUuid } from "@/lib/uuid";

// The tool a page or action works in: it must belong to this project, be of the expected kind and not be removed.
// An unknown, foreign or removed tool is "not found", like everything else a person cannot see.
export async function findTool(
  projectId: string,
  toolId: string,
  kind: ToolKind,
) {
  if (!isUuid(toolId)) return null;
  const tool = await db.query.projectTools.findFirst({
    where: and(
      eq(projectTools.id, toolId),
      eq(projectTools.projectId, projectId),
      eq(projectTools.kind, kind),
      isNull(projectTools.removedAt),
    ),
  });
  return tool ?? null;
}

// SQL for "this row's tool is on the project's home screen": add it to the WHERE of an update, delete or lookup on an item.
export const inActiveTool = (toolIdColumn: AnyColumn) =>
  sql`exists (select 1 from project_tools pt where pt.id = ${toolIdColumn} and pt.removed_at is null)`;
