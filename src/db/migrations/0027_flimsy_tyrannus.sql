CREATE TABLE "roadmap_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"tool_id" uuid NOT NULL,
	"key_result_id" uuid NOT NULL,
	"todo_id" uuid,
	"card_id" uuid,
	"event_id" uuid,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "roadmap_links_key_result_id_todo_id_unique" UNIQUE("key_result_id","todo_id"),
	CONSTRAINT "roadmap_links_key_result_id_card_id_unique" UNIQUE("key_result_id","card_id"),
	CONSTRAINT "roadmap_links_key_result_id_event_id_unique" UNIQUE("key_result_id","event_id"),
	CONSTRAINT "roadmap_links_one_target" CHECK (num_nonnulls("roadmap_links"."todo_id", "roadmap_links"."card_id", "roadmap_links"."event_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "roadmap_links" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "roadmap_links" ADD CONSTRAINT "roadmap_links_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_links" ADD CONSTRAINT "roadmap_links_tool_id_project_tools_id_fk" FOREIGN KEY ("tool_id") REFERENCES "public"."project_tools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_links" ADD CONSTRAINT "roadmap_links_key_result_id_key_results_id_fk" FOREIGN KEY ("key_result_id") REFERENCES "public"."key_results"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_links" ADD CONSTRAINT "roadmap_links_todo_id_todos_id_fk" FOREIGN KEY ("todo_id") REFERENCES "public"."todos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_links" ADD CONSTRAINT "roadmap_links_card_id_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_links" ADD CONSTRAINT "roadmap_links_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_links" ADD CONSTRAINT "roadmap_links_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "roadmap_links_key_result_id_index" ON "roadmap_links" USING btree ("key_result_id");