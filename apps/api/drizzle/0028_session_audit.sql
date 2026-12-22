CREATE TABLE "session_audit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid,
	"email" text NOT NULL,
	"action" text NOT NULL,
	"sesion_id" uuid,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "session_audit_occurred_idx" ON "session_audit" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "session_audit_usuario_occurred_idx" ON "session_audit" USING btree ("usuario_id","occurred_at");