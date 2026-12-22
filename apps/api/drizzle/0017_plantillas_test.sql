CREATE TABLE "opciones_respuesta" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pregunta_id" uuid NOT NULL,
	"texto" text NOT NULL,
	"es_correcta" boolean NOT NULL,
	"orden" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plantillas_test" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titulo" text NOT NULL,
	"descripcion" text,
	"tecnologias" text[] NOT NULL,
	"duracion_minutos" integer NOT NULL,
	"puntaje_aprobacion" integer NOT NULL,
	"version" text NOT NULL,
	"activa" boolean DEFAULT false NOT NULL,
	"fecha_publicacion" timestamp with time zone,
	"familia_id" uuid NOT NULL,
	"fecha_creacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "preguntas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plantilla_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"enunciado" text NOT NULL,
	"puntaje" integer NOT NULL,
	"orden" integer NOT NULL,
	"tecnologia" text,
	"lenguaje" text,
	"rubrica" text,
	"plantilla_codigo" text
);
--> statement-breakpoint
ALTER TABLE "opciones_respuesta" ADD CONSTRAINT "opciones_respuesta_pregunta_id_preguntas_id_fk" FOREIGN KEY ("pregunta_id") REFERENCES "public"."preguntas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preguntas" ADD CONSTRAINT "preguntas_plantilla_id_plantillas_test_id_fk" FOREIGN KEY ("plantilla_id") REFERENCES "public"."plantillas_test"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "plantillas_test_version_unique" ON "plantillas_test" USING btree ("familia_id","version");--> statement-breakpoint
CREATE UNIQUE INDEX "plantillas_test_activa_unique" ON "plantillas_test" USING btree ("familia_id") WHERE "plantillas_test"."activa";