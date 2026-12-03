CREATE TABLE "checkin_askees" (
	"question_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	CONSTRAINT "checkin_askees_question_id_user_id_pk" PRIMARY KEY("question_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "checkin_askees" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "checkin_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"tool_id" uuid NOT NULL,
	"text" text NOT NULL,
	"frequency" text NOT NULL,
	"weekdays" integer[] NOT NULL,
	"at_time" text NOT NULL,
	"start_on" date NOT NULL,
	"paused_at" timestamp with time zone,
	"created_by_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "checkin_questions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "checkin_askees" ADD CONSTRAINT "checkin_askees_question_id_checkin_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."checkin_questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkin_askees" ADD CONSTRAINT "checkin_askees_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkin_questions" ADD CONSTRAINT "checkin_questions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkin_questions" ADD CONSTRAINT "checkin_questions_tool_id_project_tools_id_fk" FOREIGN KEY ("tool_id") REFERENCES "public"."project_tools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkin_questions" ADD CONSTRAINT "checkin_questions_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "checkin_questions_tool_id_created_at_index" ON "checkin_questions" USING btree ("tool_id","created_at");