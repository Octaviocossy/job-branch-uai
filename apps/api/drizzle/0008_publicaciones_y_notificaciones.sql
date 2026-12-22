CREATE TABLE "notificaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"titulo" text NOT NULL,
	"mensaje" text NOT NULL,
	"fecha_emision" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_lectura" timestamp with time zone,
	"estado" text DEFAULT 'Pendiente' NOT NULL,
	"tipo_origen" text NOT NULL,
	"id_origen" uuid NOT NULL,
	"clave_evento" text NOT NULL,
	"estado_email" text,
	"intentos_email" integer DEFAULT 0 NOT NULL,
	"proximo_envio_email" timestamp with time zone,
	CONSTRAINT "notificaciones_evento_unique" UNIQUE("usuario_id","tipo","clave_evento")
);
--> statement-breakpoint
CREATE TABLE "preferencias_notificacion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"habilitada" boolean DEFAULT true NOT NULL,
	"recibir_email" boolean DEFAULT false NOT NULL,
	"obligatoria" boolean DEFAULT false NOT NULL,
	CONSTRAINT "preferencias_notificacion_tipo_unique" UNIQUE("usuario_id","tipo")
);
--> statement-breakpoint
CREATE TABLE "suscripcion_coincidencias" (
	"suscripcion_id" uuid NOT NULL,
	"vacante_id" uuid NOT NULL,
	CONSTRAINT "suscripcion_coincidencias_suscripcion_id_vacante_id_pk" PRIMARY KEY("suscripcion_id","vacante_id")
);
--> statement-breakpoint
CREATE TABLE "suscripciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tecnologias" text[] NOT NULL,
	"modalidad" text,
	"seniority" text,
	"estado" text DEFAULT 'Activa' NOT NULL,
	"fecha_creacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "vacantes" ALTER COLUMN "empresa_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "hitos" ADD COLUMN "autor_id" uuid;--> statement-breakpoint
ALTER TABLE "vacantes" ADD COLUMN "recruiter_usuario_id" uuid;--> statement-breakpoint
ALTER TABLE "vacantes" ADD COLUMN "estado" text;--> statement-breakpoint
ALTER TABLE "vacantes" ADD COLUMN "modalidad" text;--> statement-breakpoint
ALTER TABLE "vacantes" ADD COLUMN "seniority" text;--> statement-breakpoint
ALTER TABLE "vacantes" ADD COLUMN "fecha_publicacion" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "vacantes" ADD COLUMN "fecha_vencimiento" date;--> statement-breakpoint
ALTER TABLE "vacantes" ADD COLUMN "fecha_cierre" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "vacantes" ADD COLUMN "suscriptores_notificados_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preferencias_notificacion" ADD CONSTRAINT "preferencias_notificacion_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suscripcion_coincidencias" ADD CONSTRAINT "suscripcion_coincidencias_suscripcion_id_suscripciones_id_fk" FOREIGN KEY ("suscripcion_id") REFERENCES "public"."suscripciones"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suscripcion_coincidencias" ADD CONSTRAINT "suscripcion_coincidencias_vacante_id_vacantes_id_fk" FOREIGN KEY ("vacante_id") REFERENCES "public"."vacantes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suscripciones" ADD CONSTRAINT "suscripciones_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notificaciones_bandeja_idx" ON "notificaciones" USING btree ("usuario_id","estado","fecha_emision");--> statement-breakpoint
CREATE INDEX "notificaciones_envio_idx" ON "notificaciones" USING btree ("estado_email","proximo_envio_email");--> statement-breakpoint
CREATE INDEX "suscripciones_usuario_idx" ON "suscripciones" USING btree ("usuario_id");--> statement-breakpoint
ALTER TABLE "hitos" ADD CONSTRAINT "hitos_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vacantes" ADD CONSTRAINT "vacantes_recruiter_usuario_id_usuarios_id_fk" FOREIGN KEY ("recruiter_usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "vacantes_estado_vencimiento_idx" ON "vacantes" USING btree ("estado","fecha_vencimiento");--> statement-breakpoint
CREATE INDEX "vacantes_recruiter_idx" ON "vacantes" USING btree ("recruiter_usuario_id");--> statement-breakpoint
ALTER TABLE "vacantes" ADD CONSTRAINT "vacantes_publicada_check" CHECK (("vacantes"."recruiter_usuario_id" is null) = ("vacantes"."estado" is null));--> statement-breakpoint
ALTER TABLE "vacantes" ADD CONSTRAINT "vacantes_empresa_check" CHECK ("vacantes"."estado" is not distinct from 'Borrador' or "vacantes"."empresa_id" is not null);