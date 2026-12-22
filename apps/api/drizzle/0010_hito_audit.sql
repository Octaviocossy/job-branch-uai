UPDATE "hitos" SET "tipo" = 'Postulación' WHERE "tipo" IS NULL;--> statement-breakpoint
ALTER TABLE "hitos" ALTER COLUMN "tipo" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "hitos" ADD COLUMN "registrado_en" timestamp with time zone DEFAULT clock_timestamp() NOT NULL;