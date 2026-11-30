"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { isToolId } from "@/lib/tools";
import { requireMember } from "@/server/access";

// Bound in the page: <form action={setProjectTool.bind(null, projectId, "todos", true)}>.
// Any member (or Admin) can customise. Nothing is deleted: the tools have no data of their own yet, and later steps keep it when a tool is turned off.
export async function setProjectTool(
  projectId: string,
  tool: string,
  on: boolean,
) {
  await requireMember(projectId);
  if (!isToolId(tool)) return; // arguments come from the browser
  await db
    .update(projects)
    .set({
      tools: on
        ? sql`case when ${tool} = any(${projects.tools}) then ${projects.tools} else array_append(${projects.tools}, ${tool}) end`
        : sql`array_remove(${projects.tools}, ${tool})`,
    })
    .where(eq(projects.id, projectId));
  revalidatePath(`/projects/${projectId}`, "layout");
}
