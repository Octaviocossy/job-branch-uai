-- Development data is reset with the seed, not converted. These statements only keep a database that is migrated
-- before its reset from breaking invariants 9 and 25.
ALTER TABLE "hitos" ADD COLUMN "registrado_en" timestamp with time zone DEFAULT clock_timestamp() NOT NULL;--> statement-breakpoint
-- An old Hito has no server time: midnight of its own date in Argentina stands in, one second per position. A null
-- author meant the branch's owner and now means SYSTEM, whose text both parties read, so the owner is written down.
WITH "orden" AS (
	SELECT "id", row_number() OVER (PARTITION BY "rama_id" ORDER BY "date", "status" = 'Archivado', "status" <> 'Enviado', "id") AS "posicion"
	FROM "hitos"
)
UPDATE "hitos" SET
	"registrado_en" = ("hitos"."date"::timestamp AT TIME ZONE 'America/Argentina/Buenos_Aires') + "orden"."posicion" * interval '1 second',
	"autor_id" = COALESCE("hitos"."autor_id", "applications"."usuario_id"),
	"tipo" = CASE
		WHEN "hitos"."status" = 'Archivado' THEN 'Archivo'
		WHEN "orden"."posicion" = 1 OR "hitos"."status" = 'Enviado' THEN 'Postulación'
		WHEN "hitos"."status" = 'Rechazado' THEN 'Candidato Rechazado'
		ELSE "hitos"."status"
	END
FROM "orden", "applications"
WHERE "orden"."id" = "hitos"."id" AND "applications"."id" = "hitos"."rama_id";--> statement-breakpoint
ALTER TABLE "hitos" ALTER COLUMN "tipo" SET NOT NULL;--> statement-breakpoint
-- `Archivado` is no status any more: the archive's Hito, and then its branch, take back the status the branch had.
UPDATE "hitos" AS "archivo" SET "status" = COALESCE((
	SELECT "previo"."status" FROM "hitos" AS "previo"
	WHERE "previo"."rama_id" = "archivo"."rama_id" AND "previo"."status" <> 'Archivado'
	ORDER BY "previo"."registrado_en" DESC LIMIT 1
), 'Enviado')
WHERE "archivo"."status" = 'Archivado';--> statement-breakpoint
UPDATE "applications" SET "archived" = true, "status" = COALESCE((
	SELECT "hitos"."status" FROM "hitos"
	WHERE "hitos"."rama_id" = "applications"."id"
	ORDER BY "hitos"."registrado_en" DESC LIMIT 1
), 'Enviado')
WHERE "status" = 'Archivado';
