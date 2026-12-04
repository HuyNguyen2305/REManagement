ALTER TABLE "events" ADD COLUMN "link" text;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "circled" boolean DEFAULT false NOT NULL;