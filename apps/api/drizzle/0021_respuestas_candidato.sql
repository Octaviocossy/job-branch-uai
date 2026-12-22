CREATE TABLE "respuestas_candidato" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"evaluacion_id" uuid NOT NULL,
	"pregunta_id" uuid NOT NULL,
	"contenido" text NOT NULL,
	"fecha_respuesta" timestamp with time zone NOT NULL,
	"puntaje_asignado" integer,
	"requiere_revision" boolean DEFAULT false NOT NULL,
	CONSTRAINT "respuestas_evaluacion_pregunta_unique" UNIQUE("evaluacion_id","pregunta_id")
);
--> statement-breakpoint
ALTER TABLE "respuestas_candidato" ADD CONSTRAINT "respuestas_candidato_evaluacion_id_evaluaciones_tecnicas_id_fk" FOREIGN KEY ("evaluacion_id") REFERENCES "public"."evaluaciones_tecnicas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "respuestas_candidato" ADD CONSTRAINT "respuestas_candidato_pregunta_id_preguntas_id_fk" FOREIGN KEY ("pregunta_id") REFERENCES "public"."preguntas"("id") ON DELETE no action ON UPDATE no action;