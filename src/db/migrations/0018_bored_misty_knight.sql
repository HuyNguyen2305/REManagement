CREATE TABLE "project_tools" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"removed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "project_tools" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "tool_id" uuid;--> statement-breakpoint
ALTER TABLE "files" ADD COLUMN "tool_id" uuid;--> statement-breakpoint
ALTER TABLE "folders" ADD COLUMN "tool_id" uuid;--> statement-breakpoint
ALTER TABLE "message_categories" ADD COLUMN "tool_id" uuid;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "tool_id" uuid;--> statement-breakpoint
ALTER TABLE "todo_lists" ADD COLUMN "tool_id" uuid;--> statement-breakpoint
ALTER TABLE "project_tools" ADD CONSTRAINT "project_tools_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "project_tools_project_id_position_index" ON "project_tools" USING btree ("project_id","position");--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_tool_id_project_tools_id_fk" FOREIGN KEY ("tool_id") REFERENCES "public"."project_tools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "files_tool_id_project_tools_id_fk" FOREIGN KEY ("tool_id") REFERENCES "public"."project_tools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "folders" ADD CONSTRAINT "folders_tool_id_project_tools_id_fk" FOREIGN KEY ("tool_id") REFERENCES "public"."project_tools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message_categories" ADD CONSTRAINT "message_categories_tool_id_project_tools_id_fk" FOREIGN KEY ("tool_id") REFERENCES "public"."project_tools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_tool_id_project_tools_id_fk" FOREIGN KEY ("tool_id") REFERENCES "public"."project_tools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "todo_lists" ADD CONSTRAINT "todo_lists_tool_id_project_tools_id_fk" FOREIGN KEY ("tool_id") REFERENCES "public"."project_tools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Backfill: each tool a project has turned on becomes a project_tools row (same name, same order).
INSERT INTO "project_tools" ("project_id", "kind", "name", "position")
SELECT p."id", k."kind",
  COALESCE(NULLIF(p."tool_names" ->> k."kind", ''), CASE k."kind" WHEN 'files' THEN 'Files' WHEN 'todos' THEN 'To-dos' WHEN 'messages' THEN 'Message board' WHEN 'schedule' THEN 'Calendar' ELSE k."kind" END),
  k."ord"::int
FROM "projects" p, unnest(p."tools") WITH ORDINALITY AS k("kind", "ord");
--> statement-breakpoint
-- A tool that was turned off but still holds content comes back as a removed tool, so nothing is lost.
INSERT INTO "project_tools" ("project_id", "kind", "name", "position", "removed_at")
SELECT c."project_id", c."kind",
  COALESCE(NULLIF(p."tool_names" ->> c."kind", ''), CASE c."kind" WHEN 'files' THEN 'Files' WHEN 'todos' THEN 'To-dos' WHEN 'messages' THEN 'Message board' ELSE 'Calendar' END),
  99, now()
FROM (
  SELECT DISTINCT "project_id", 'files' AS "kind" FROM "folders"
  UNION SELECT "project_id", 'files' FROM "files"
  UNION SELECT "project_id", 'todos' FROM "todo_lists"
  UNION SELECT "project_id", 'messages' FROM "messages"
  UNION SELECT "project_id", 'schedule' FROM "events"
) c
JOIN "projects" p ON p."id" = c."project_id"
WHERE NOT EXISTS (SELECT 1 FROM "project_tools" t WHERE t."project_id" = c."project_id" AND t."kind" = c."kind");
--> statement-breakpoint
UPDATE "folders" SET "tool_id" = (SELECT t."id" FROM "project_tools" t WHERE t."project_id" = "folders"."project_id" AND t."kind" = 'files' ORDER BY t."position" LIMIT 1);
--> statement-breakpoint
UPDATE "files" SET "tool_id" = (SELECT t."id" FROM "project_tools" t WHERE t."project_id" = "files"."project_id" AND t."kind" = 'files' ORDER BY t."position" LIMIT 1);
--> statement-breakpoint
UPDATE "todo_lists" SET "tool_id" = (SELECT t."id" FROM "project_tools" t WHERE t."project_id" = "todo_lists"."project_id" AND t."kind" = 'todos' ORDER BY t."position" LIMIT 1);
--> statement-breakpoint
UPDATE "messages" SET "tool_id" = (SELECT t."id" FROM "project_tools" t WHERE t."project_id" = "messages"."project_id" AND t."kind" = 'messages' ORDER BY t."position" LIMIT 1);
--> statement-breakpoint
UPDATE "events" SET "tool_id" = (SELECT t."id" FROM "project_tools" t WHERE t."project_id" = "events"."project_id" AND t."kind" = 'schedule' ORDER BY t."position" LIMIT 1);
--> statement-breakpoint
-- Categories belong to a Message board tool; a project with none loses its unused default five.
UPDATE "message_categories" SET "tool_id" = (SELECT t."id" FROM "project_tools" t WHERE t."project_id" = "message_categories"."project_id" AND t."kind" = 'messages' ORDER BY t."position" LIMIT 1);
--> statement-breakpoint
DELETE FROM "message_categories" WHERE "tool_id" IS NULL;
