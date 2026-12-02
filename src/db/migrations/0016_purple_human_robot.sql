CREATE TABLE "message_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"emoji" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "message_categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "category_id" uuid;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "pinned_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "message_categories" ADD CONSTRAINT "message_categories_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "message_categories_project_id_index" ON "message_categories" USING btree ("project_id");--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_category_id_message_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."message_categories"("id") ON DELETE set null ON UPDATE no action;
-- Give every existing project the five default categories (new projects get them when created).
INSERT INTO "message_categories" ("project_id", "emoji", "name")
SELECT p."id", c."emoji", c."name"
FROM "projects" p
CROSS JOIN (VALUES ('📢', 'Announcement'), ('✨', 'FYI'), ('💗', 'Heartbeat'), ('💡', 'Pitch'), ('👋', 'Question')) AS c("emoji", "name");
