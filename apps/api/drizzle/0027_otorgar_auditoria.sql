-- Custom migration: gives the Administradores that already exist the root new ones get from the seed. Once, as in 0009:
-- a grant removed afterwards has to stay removed. Postulantes and Recruiters reach it through their Pipeline root.
-- The ids are the permanent ones of modules/security/domain/catalogo-matriz.ts; the boot sync adds the Acciones. On an
-- empty database there is no Pipeline to hang it from yet, nor anyone to grant it to: the boot sync creates both.
INSERT INTO "componentes" ("id", "tipo", "nombre", "descripcion", "padre_id")
SELECT 'a6a06bd2-3f8f-4f0d-a9a0-ae0e62f9d3e1', 'grupo', 'Auditoría', 'Historial de auditoría de ramas y chat', c."id"
FROM "componentes" c
WHERE c."id" = 'ad253ccd-56be-49d1-a9b2-f2eb40dfc02b'
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "persona_componentes" ("persona_id", "componente_id")
SELECT p."id", c."id"
FROM "personas" p
JOIN "componentes" c ON c."id" = 'a6a06bd2-3f8f-4f0d-a9a0-ae0e62f9d3e1'
WHERE p."tipo" = 'administrador'
ON CONFLICT DO NOTHING;
