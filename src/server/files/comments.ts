"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { fileComments, files } from "@/db/schema";
import { parseComment } from "@/lib/comment";
import { isUuid } from "@/lib/uuid";
import { requireMember } from "@/server/access";
import { logActivity } from "@/server/activity";

export type CommentState = { error?: string; posted?: number };

export async function addComment(
  projectId: string,
  fileId: string,
  prev: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const { user, project } = await requireMember(projectId);
  if (!project.tools.includes("files"))
    return { error: "That file no longer exists." };
  const parsed = parseComment(formData.get("body"));
  if ("error" in parsed) return parsed;
  if (!isUuid(fileId)) return { error: "That file no longer exists." };

  const ok = await db.transaction(async (tx) => {
    const [file] = await tx
      .select({ name: files.name })
      .from(files)
      .where(
        and(
          eq(files.id, fileId),
          eq(files.projectId, projectId),
          isNull(files.deletedAt),
        ),
      );
    if (!file) return false;
    await tx
      .insert(fileComments)
      .values({ fileId, authorId: user.id, body: parsed.body });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "commented",
      subjectType: "file",
      subjectId: fileId,
      summary: `commented on ${file.name}`,
    });
    return true;
  });
  if (!ok) return { error: "That file no longer exists." };
  revalidatePath(`/projects/${projectId}/files/f/${fileId}`);
  return { posted: (prev.posted ?? 0) + 1 }; // a new value each time, so the form can clear itself
}
