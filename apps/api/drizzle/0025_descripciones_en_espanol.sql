-- Custom migration: the default descriptions of the permission groups, in Spanish (invariant 30). The boot sync never
-- rewrites a group that exists. Matching the old text leaves alone the ones an Administrador has changed.
UPDATE "componentes" AS c
SET "descripcion" = d."nueva"
FROM (VALUES
	('Own session and permissions (CU-14)', 'Sesión y permisos propios (CU-14)'),
	('Application-branch management (CU-02, CU-06–CU-09)', 'Gestión de ramas de aplicación (CU-02, CU-06–CU-09)'),
	('Chat of an application branch', 'Chat de una rama de aplicación'),
	('Evaluations of an application branch (CU-22–CU-24)', 'Evaluaciones de una rama de aplicación (CU-22–CU-24)'),
	('A Recruiter''s own vacancies (CU-26)', 'Vacantes propias de un Recruiter (CU-26)'),
	('A published vacancy''s detail (CU-26, CU-29)', 'Detalle de una vacante publicada (CU-26, CU-29)'),
	('Applying to a published vacancy (CU-02)', 'Búsqueda de vacantes publicadas y postulación (CU-02)'),
	('Finding a published vacancy and applying to it (CU-02)', 'Búsqueda de vacantes publicadas y postulación (CU-02)'),
	('Administration of ListaUsuarios (CU-15)', 'Administración de ListaUsuarios (CU-15)'),
	('Database backup and restore', 'Copia y restauración de la base de datos'),
	('A Recruiter''s own contact (CU-12)', 'Contacto propio de un Recruiter (CU-12)'),
	('Reassignment and reactivation (CU-09, CU-12)', 'Reasignación y reactivación (CU-09, CU-12)'),
	('Test bank, assignment and correction (CU-21, CU-22, CU-24)', 'Banco de tests, asignación y corrección (CU-21, CU-22, CU-24)'),
	('Take an assigned test (CU-23)', 'Rendir un test asignado (CU-23)')
) AS d("anterior", "nueva")
WHERE c."tipo" = 'grupo' AND c."descripcion" = d."anterior";
