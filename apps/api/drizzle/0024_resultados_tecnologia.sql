CREATE TABLE "resultados_tecnologia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"evaluacion_id" uuid NOT NULL,
	"tecnologia" text NOT NULL,
	"puntaje_obtenido" integer NOT NULL,
	"puntaje_maximo" integer NOT NULL,
	"aprobada" boolean NOT NULL,
	CONSTRAINT "resultados_evaluacion_tecnologia_unique" UNIQUE("evaluacion_id","tecnologia")
);
--> statement-breakpoint
ALTER TABLE "resultados_tecnologia" ADD CONSTRAINT "resultados_tecnologia_evaluacion_id_evaluaciones_tecnicas_id_fk" FOREIGN KEY ("evaluacion_id") REFERENCES "public"."evaluaciones_tecnicas"("id") ON DELETE no action ON UPDATE no action;