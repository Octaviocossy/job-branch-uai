CREATE TABLE "branch_audit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_id" uuid NOT NULL,
	"actor_user_id" uuid,
	"action" text NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"before_snapshot" jsonb,
	"after_snapshot" jsonb,
	"hito_id" uuid,
	"correlation_id" uuid
);
--> statement-breakpoint
CREATE TABLE "chat_audit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_id" uuid NOT NULL,
	"conversation_id" uuid,
	"message_id" uuid,
	"actor_user_id" uuid,
	"recipient_user_id" uuid,
	"action" text NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"message_count" integer
);
--> statement-breakpoint
CREATE INDEX "branch_audit_branch_occurred_idx" ON "branch_audit" USING btree ("branch_id","occurred_at");--> statement-breakpoint
CREATE INDEX "chat_audit_branch_occurred_idx" ON "chat_audit" USING btree ("branch_id","occurred_at");--> statement-breakpoint
CREATE INDEX "chat_audit_conversation_idx" ON "chat_audit" USING btree ("conversation_id");--> statement-breakpoint
CREATE INDEX "chat_audit_message_idx" ON "chat_audit" USING btree ("message_id");