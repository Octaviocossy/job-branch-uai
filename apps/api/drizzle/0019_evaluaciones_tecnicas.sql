CREATE TABLE "evaluaciones_tecnicas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rama_id" uuid NOT NULL,
	"plantilla_id" uuid NOT NULL,
	"recruiter_usuario_id" uuid NOT NULL,
	"fecha_asignacion" timestamp with time zone NOT NULL,
	"fecha_limite" timestamp with time zone NOT NULL,
	"fecha_inicio" timestamp with time zone,
	"fecha_entrega" timestamp with time zone,
	"fecha_veredicto" timestamp with time zone,
	"estado" text NOT NULL,
	"puntaje_obtenido" integer,
	"puntaje_maximo" integer NOT NULL,
	"aprobada" boolean
);
--> statement-breakpoint
ALTER TABLE "evaluaciones_tecnicas" ADD CONSTRAINT "evaluaciones_tecnicas_rama_id_applications_id_fk" FOREIGN KEY ("rama_id") REFERENCES "public"."applications"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluaciones_tecnicas" ADD CONSTRAINT "evaluaciones_tecnicas_plantilla_id_plantillas_test_id_fk" FOREIGN KEY ("plantilla_id") REFERENCES "public"."plantillas_test"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluaciones_tecnicas" ADD CONSTRAINT "evaluaciones_tecnicas_recruiter_usuario_id_usuarios_id_fk" FOREIGN KEY ("recruiter_usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "evaluaciones_rama_idx" ON "evaluaciones_tecnicas" USING btree ("rama_id");--> statement-breakpoint
CREATE UNIQUE INDEX "evaluaciones_vigente_unique" ON "evaluaciones_tecnicas" USING btree ("rama_id","plantilla_id") WHERE "evaluaciones_tecnicas"."estado" in ('Asignada', 'EnCurso');