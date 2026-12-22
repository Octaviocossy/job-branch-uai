-- Custom migration: gives the accounts that already exist what new ones get at registration. It is a migration, not a
-- boot step, because it must run once: a grant an Administrador removes afterwards has to stay removed.
-- The ids are the permanent ones of modules/security/domain/catalogo-matriz.ts; the boot sync adds their Acciones.
INSERT INTO "componentes" ("id", "tipo", "nombre", "descripcion") VALUES
	('280e7c15-7797-4d33-9af7-f1cb3e2d34d4', 'grupo', 'Publicaciones', 'A Recruiter''s own vacancies (CU-26)'),
	('836c36d9-8d6d-4f85-9240-faa266b17a4b', 'grupo', 'Consulta de vacantes', 'A published vacancy''s detail (CU-26, CU-29)'),
	('903c4ad2-9ecc-4a57-902e-304f0eabad22', 'grupo', 'Postulación', 'Applying to a published vacancy (CU-02)'),
	('6bbaa340-1ba5-4e39-b0b1-76428cfa751e', 'grupo', 'Alertas', 'CU-27'),
	('155fd3a1-730e-40cc-b190-b34c6a796c00', 'grupo', 'Notificaciones', 'CU-29, CU-30')
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "persona_componentes" ("persona_id", "componente_id")
SELECT p."id", g."id"
FROM "personas" p
JOIN (VALUES
	('recruiter', '280e7c15-7797-4d33-9af7-f1cb3e2d34d4'::uuid),
	('recruiter', '836c36d9-8d6d-4f85-9240-faa266b17a4b'::uuid),
	('recruiter', '155fd3a1-730e-40cc-b190-b34c6a796c00'::uuid),
	('postulante', '836c36d9-8d6d-4f85-9240-faa266b17a4b'::uuid),
	('postulante', '903c4ad2-9ecc-4a57-902e-304f0eabad22'::uuid),
	('postulante', '6bbaa340-1ba5-4e39-b0b1-76428cfa751e'::uuid),
	('postulante', '155fd3a1-730e-40cc-b190-b34c6a796c00'::uuid)
) AS g("tipo", "id") ON g."tipo" = p."tipo"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "preferencias_notificacion" ("usuario_id", "tipo", "habilitada", "recibir_email", "obligatoria")
SELECT p."usuario_id", t."tipo", true, false, p."tipo" = 'recruiter' AND t."tipo" = 'RECORDATORIO_SEGUIMIENTO'
FROM "personas" p
JOIN (VALUES
	('postulante', 'NUEVA_VACANTE'),
	('postulante', 'CAMBIO_ESTADO_RAMA'),
	('postulante', 'RECORDATORIO_SEGUIMIENTO'),
	('postulante', 'MENSAJE_RECIBIDO'),
	('postulante', 'RESULTADO_EVALUACION'),
	('recruiter', 'CAMBIO_ESTADO_RAMA'),
	('recruiter', 'RECORDATORIO_SEGUIMIENTO'),
	('recruiter', 'MENSAJE_RECIBIDO'),
	('recruiter', 'RESULTADO_EVALUACION')
) AS t("rol", "tipo") ON t."rol" = p."tipo"
ON CONFLICT DO NOTHING;
