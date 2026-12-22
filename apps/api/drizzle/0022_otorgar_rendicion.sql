-- Custom migration: gives the Postulantes that already exist the root new ones get at registration. Once, as in 0009:
-- a grant an Administrador removes afterwards has to stay removed.
-- The id is the permanent one of modules/security/domain/catalogo-matriz.ts; the boot sync adds its Acciones.
INSERT INTO "componentes" ("id", "tipo", "nombre", "descripcion") VALUES
	('fae5c6d8-3c8e-4808-9597-6e153ba10034', 'grupo', 'Rendición de evaluaciones', 'Take an assigned test (CU-23)')
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "persona_componentes" ("persona_id", "componente_id")
SELECT p."id", 'fae5c6d8-3c8e-4808-9597-6e153ba10034'::uuid
FROM "personas" p
WHERE p."tipo" = 'postulante'
ON CONFLICT DO NOTHING;
