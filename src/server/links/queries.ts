import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { externalLinks } from "@/db/schema";

// The project's links, oldest first (the order they were added).
export const listLinks = (projectId: string) =>
  db
    .select({
      id: externalLinks.id,
      service: externalLinks.service,
      name: externalLinks.name,
      url: externalLinks.url,
    })
    .from(externalLinks)
    .where(eq(externalLinks.projectId, projectId))
    .orderBy(asc(externalLinks.createdAt), asc(externalLinks.id));
