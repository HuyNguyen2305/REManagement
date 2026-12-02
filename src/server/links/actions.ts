"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { externalLinks } from "@/db/schema";
import { isUuid } from "@/lib/uuid";
import { requireMember } from "@/server/access";
import { logActivity } from "@/server/activity";
import { parseLinkInput } from "./validate";

export type LinkState = { error?: string; ok?: boolean };

const GONE = "That link no longer exists.";
const refresh = (projectId: string) =>
  revalidatePath(`/projects/${projectId}`, "layout");

// Any member (or Admin) can add a link. Bound in the dialog: addLink.bind(null, projectId, service).
export async function addLink(
  projectId: string,
  service: string,
  _prev: LinkState,
  formData: FormData,
): Promise<LinkState> {
  const { user } = await requireMember(projectId);
  const parsed = parseLinkInput(service, formData);
  if ("error" in parsed) return parsed;
  await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(externalLinks)
      .values({ projectId, service, createdById: user.id, ...parsed })
      .returning({ id: externalLinks.id });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "added",
      subjectType: "link",
      subjectId: row.id,
      summary: `added the link ${parsed.name}`,
    });
  });
  refresh(projectId);
  return { ok: true };
}

// The service stays; only the title and address change (the address must still fit the service).
export async function updateLink(
  projectId: string,
  linkId: string,
  _prev: LinkState,
  formData: FormData,
): Promise<LinkState> {
  await requireMember(projectId);
  if (!isUuid(linkId)) return { error: GONE };
  const [link] = await db
    .select({ service: externalLinks.service })
    .from(externalLinks)
    .where(
      and(eq(externalLinks.id, linkId), eq(externalLinks.projectId, projectId)),
    );
  if (!link) return { error: GONE };
  const parsed = parseLinkInput(link.service, formData);
  if ("error" in parsed) return parsed;
  await db
    .update(externalLinks)
    .set(parsed)
    .where(eq(externalLinks.id, linkId));
  refresh(projectId);
  return { ok: true };
}

// Deleted for good (the trash for links comes with step 22).
export async function deleteLink(
  projectId: string,
  linkId: string,
): Promise<LinkState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(linkId)) return { error: GONE };
  const found = await db.transaction(async (tx) => {
    const [row] = await tx
      .delete(externalLinks)
      .where(
        and(
          eq(externalLinks.id, linkId),
          eq(externalLinks.projectId, projectId),
        ),
      )
      .returning({ name: externalLinks.name });
    if (!row) return false;
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "deleted",
      subjectType: "link",
      subjectId: linkId,
      summary: `deleted the link ${row.name}`,
    });
    return true;
  });
  if (!found) return { error: GONE };
  refresh(projectId);
  return { ok: true };
}
