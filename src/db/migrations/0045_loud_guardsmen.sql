CREATE TABLE "checkin_answer_replies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"answer_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "checkin_answer_replies" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "checkin_answer_replies" ADD CONSTRAINT "checkin_answer_replies_answer_id_checkin_answers_id_fk" FOREIGN KEY ("answer_id") REFERENCES "public"."checkin_answers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkin_answer_replies" ADD CONSTRAINT "checkin_answer_replies_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "checkin_answer_replies_answer_id_created_at_index" ON "checkin_answer_replies" USING btree ("answer_id","created_at");