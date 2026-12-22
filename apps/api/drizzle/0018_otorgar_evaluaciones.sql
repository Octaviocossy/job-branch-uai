-- Custom migration: gives the Recruiters that already exist the root new ones get at registration. Once, as in 0009:
-- a grant an Administrador removes afterwards has to stay removed.
-- The id is the permanent one of modules/security/domain/catalogo-matriz.ts; the boot sync adds its Acciones.
INSERT INTO "componentes" ("id", "tipo", "nombre", "descripcion") VALUES
	('a7774703-cf9a-4d44-bebc-05e9168df97a', 'grupo', 'Evaluaciones técnicas', 'Test bank, assignment and correction (CU-21, CU-22, CU-24)')
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "persona_componentes" ("persona_id", "componente_id")
SELECT p."id", 'a7774703-cf9a-4d44-bebc-05e9168df97a'::uuid
FROM "personas" p
WHERE p."tipo" = 'recruiter'
ON CONFLICT DO NOTHING;
