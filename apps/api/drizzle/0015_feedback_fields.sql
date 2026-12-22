ALTER TABLE "feedback" ADD COLUMN "fortalezas" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "feedback" ALTER COLUMN "fortalezas" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "feedback" ADD COLUMN "debilidades" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "feedback" ALTER COLUMN "debilidades" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "feedback" ADD COLUMN "veredicto" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "feedback" ALTER COLUMN "veredicto" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_hito_id_unique" UNIQUE("hito_id");