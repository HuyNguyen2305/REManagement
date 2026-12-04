CREATE TABLE "checkin_answer_hides" (
	"answer_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	CONSTRAINT "checkin_answer_hides_answer_id_user_id_pk" PRIMARY KEY("answer_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "checkin_answer_hides" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "checkin_answers" ADD COLUMN "edited_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "checkin_answer_hides" ADD CONSTRAINT "checkin_answer_hides_answer_id_checkin_answers_id_fk" FOREIGN KEY ("answer_id") REFERENCES "public"."checkin_answers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checkin_answer_hides" ADD CONSTRAINT "checkin_answer_hides_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;