-- Custom migration: gives the Administradores that already exist the root new ones get from the seed. Once, as in 0009:
-- a grant removed afterwards has to stay removed.
-- The id is the permanent one of modules/security/domain/catalogo-matriz.ts; the boot sync adds its Acciones.
INSERT INTO "componentes" ("id", "tipo", "nombre", "descripcion") VALUES
	('b0c1a7de-5c4e-4a53-9d0e-2f1f6a9c7b18', 'grupo', 'Reportes de auditoría', 'Trazabilidad de ramas e inicios y cierres de sesión')
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "persona_componentes" ("persona_id", "componente_id")
SELECT p."id", 'b0c1a7de-5c4e-4a53-9d0e-2f1f6a9c7b18'::uuid
FROM "personas" p
WHERE p."tipo" = 'administrador'
ON CONFLICT DO NOTHING;
