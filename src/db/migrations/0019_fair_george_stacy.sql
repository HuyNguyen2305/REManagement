ALTER TABLE "events" ALTER COLUMN "tool_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "files" ALTER COLUMN "tool_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "folders" ALTER COLUMN "tool_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "message_categories" ALTER COLUMN "tool_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "messages" ALTER COLUMN "tool_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "todo_lists" ALTER COLUMN "tool_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "tools";--> statement-breakpoint
ALTER TABLE "projects" DROP COLUMN "tool_names";