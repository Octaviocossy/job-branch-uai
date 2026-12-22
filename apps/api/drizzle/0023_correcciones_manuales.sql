CREATE TABLE "correcciones_manuales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"respuesta_id" uuid NOT NULL,
	"evaluador_usuario_id" uuid NOT NULL,
	"fecha_correccion" timestamp with time zone NOT NULL,
	"observaciones" text NOT NULL,
	"puntaje_ajustado" integer NOT NULL,
	CONSTRAINT "correcciones_respuesta_unique" UNIQUE("respuesta_id")
);
--> statement-breakpoint
ALTER TABLE "correcciones_manuales" ADD CONSTRAINT "correcciones_manuales_respuesta_id_respuestas_candidato_id_fk" FOREIGN KEY ("respuesta_id") REFERENCES "public"."respuestas_candidato"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "correcciones_manuales" ADD CONSTRAINT "correcciones_manuales_evaluador_usuario_id_usuarios_id_fk" FOREIGN KEY ("evaluador_usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;