-- Custom migration: gives the accounts that already exist the two roots new ones get at registration (or from the
-- seed). Once, as in 0009: a grant an Administrador removes afterwards has to stay removed.
-- The ids are the permanent ones of modules/security/domain/catalogo-matriz.ts; the boot sync adds their Acciones.
INSERT INTO "componentes" ("id", "tipo", "nombre", "descripcion") VALUES
	('d4105d16-7615-4a01-b3ee-5a6bd0dda3bd', 'grupo', 'Datos de contacto', 'A Recruiter''s own contact (CU-12)'),
	('cf30bf87-b5e9-4ab9-8c08-9ec92c860eb8', 'grupo', 'Administración de ramas', 'Reassignment and reactivation (CU-09, CU-12)')
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "persona_componentes" ("persona_id", "componente_id")
SELECT p."id", g."id"
FROM "personas" p
JOIN (VALUES
	('recruiter', 'd4105d16-7615-4a01-b3ee-5a6bd0dda3bd'::uuid),
	('administrador', 'cf30bf87-b5e9-4ab9-8c08-9ec92c860eb8'::uuid)
) AS g("tipo", "id") ON g."tipo" = p."tipo"
ON CONFLICT DO NOTHING;
