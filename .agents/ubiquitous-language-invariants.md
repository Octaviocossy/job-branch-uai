# Ubiquitous Language — Invariants

> Every invariant **this project's product** commits to. A breach of one is a **hard violation**
> at the review gate. **Owned by the project** — the scaffold ships this file empty and never
> rewrites it. The harness's own invariants live in
> `.agents/ubiquitous-language-invariants-scaffold.md` (scaffold-owned, identifiers `S1`, `S2`, …);
> do not copy them here. Number product invariants plainly — `**1. …**`, `**2. …**` — and append,
> never renumber, so a citation stays stable and never collides with an `S` identifier.
>
> **Last updated:** 2026-12-22
> **Budget:** notes 600 · warn 24576 · fail 32768 (bytes)

---

## Invariants and relationships

- **1. Entity cardinalities.** `Empresa 1—0..* Vacante`; `Vacante 1—0..* Application`;
  `Usuario (Postulante) 1—0..* CvVersion`; `Usuario (Postulante) 1—0..* Application`;
  `CvVersion 1—0..* Application` (the version used at apply time); `Application 1—1..* Hito`
  (its `timeline`); `Hito 1—0..1 Feedback`; `Application 1—0..* Recordatorio`;
  `Usuario (Recruiter) 1—0..* Vacante`; `Usuario (Postulante) 1—0..* Suscripcion`;
  `Usuario 1—0..* Notificacion`; `Usuario 1—0..* PreferenciaNotificacion`. Only a `Borrador`
  Vacante may have no Empresa.
- **2. A Usuario's role — its Persona's `tipo` — never changes.** It is chosen at registration — `postulante` or
  `recruiter` (BR-3) — except `administrador`, which only the seed assigns; no registration may
  choose it.
- **3. `passwordHash` never leaves `apps/api`.** It is stored only in `usuarios.password_hash` and
  read only by the Usuario entity to `autenticar`; no `@repo/models` type carries it — not
  `Usuario`, not `MeResponse`.
  The exception is a backup file, which carries the column so that people can still sign in after a
  restore (ADR-0103).
- **4. A Postulante has at most one Output Profile.** Making a CvVersion the Output Profile
  demotes the current one (BR-5).
- **5. A CvVersion leaves `borrador` only with a file attached** (BR-9).
- **6. A CV file is at most 10 MB** (`archivoCv`, BR-6).
- **7. An `archivado` CvVersion backs no new Application,** but keeps its ROI history (BR-10).
- **8. Every Application status change is recorded as a Hito** in that Application's `timeline`.
- **9. Nobody records a Hito by hand on a terminal or archived Application.** `AddHitoUseCase`
  refuses it with `POSTULACION_FINALIZADA` or `POSTULACION_ARCHIVADA` (HTTP 409). The Hitos that
  an action appends by itself (`Archivo`, `Asignación de responsable`, `Reactivación`) are exempt.
  Archiving is a flag, not a status: it keeps the last status and records its reason in the
  `Archivo` Hito.
- **10. Permissions are checked per request** (BR-4). Every endpoint except registration, login
  and health carries its own Accion through `@RequiereAccion('<codigo>')` and `PermissionsGuard`,
  and is served only when the permission tree of the caller's Persona grants that code.
- **11. `apps/web` never re-declares a domain shape.** Its view-models are the `@repo/models`
  Zod-inferred types, re-exported through `apps/web/models/index.ts`.
- **12. Security cardinalities.** `Usuario 1—1 Persona`; `Usuario 1—0..* Sesion`;
  `Persona *—1..* ComponentePermiso` (the roots it holds — a Persona never holds none, RF_Core_14);
  `ComponentePermiso 0..1—0..* ComponentePermiso` (`contiene`: one parent at most);
  `Accion *—1 Formulario`; `Formulario *—1 Modulo`.
- **13. Permissions are resolved when a Sesion starts** (RF_Core_15, CU-15). Its
  ContextoSeguridad is built once from the Persona's roots and lives as long as the Sesion; a grant
  change applies from the next login.
- **14. A Sesion stores its token's SHA-256, never the token, and ends by expiry, never by
  deletion.** `tokenJWT` holds the hash; logout sets `fechaExpiracion` to the moment of logout.
  The exception is a restore, which replaces the content of every table (ADR-0103).
- **15. The matrix decides which action; the use case decides on which data.** Ownership — a
  Postulante's own Applications and CvVersions, the evaluations assigned to a Postulante — is
  enforced by the use case, never encoded in the Composite.
- **16. The responsible Recruiter of an Application is the one who published its Vacante** (RF12)
  until an Administrador reassigns it, the only way it changes. Each assignment is a Hito. An
  Application to a Vacante externa has none and cannot be assigned one.
- **17. Only a `Publicada`, unexpired Vacante admits a new Application,** whether applied to or
  cloned into, and one Postulante holds at most one non-archived Application to it. A Vacante
  externa is exempt.
- **18. An EvaluacionTecnica has one attempt, timed by the server.** When its duration runs out or
  its `fechaLimite` passes, an attempt in progress is delivered with what was answered; only one
  never started becomes `Vencida` (RF_Core_23, over the contradicting RN-06).
- **19. A verdict waits for the CorreccionManual of every answered code item and is immutable.** An
  item left blank scores zero without one. A revision takes a new EvaluacionTecnica (RF24).
- **20. Only a `Corregida` EvaluacionTecnica changes metrics** — never one `Vencida` or archived
  without a verdict. An approved one counts as an interview in its CvVersion's ROI, once per
  Application, wherever that ROI is shown (RF25).
- **21. A Vacante notifies its subscribers once, on its first publication.** Resuming or renewing it
  notifies nobody.
- **22. A Postulante has at most 5 active Suscripciones, and no two with equal criteria.**
- **23. In-app delivery is mandatory; email is an additional copy.** The outcome of the email never
  changes a Notificacion's `estado`.
- **24. One event gives one recipient at most one Notificacion,** guaranteed by the unique
  `(usuario_id, tipo, clave_evento)`.
- **25. A Recruiter never receives an Application's private data:** the Postulante's `notes` and
  `salary`, and the `observaciones` of a Hito the Postulante wrote. The mirror holds: the
  Postulante never receives the `observaciones` of a Hito a Recruiter or an Administrador wrote.
  Both parties read those that SYSTEM writes, those of an `Asignación de responsable` and those of an
  EvaluacionTecnica's Hitos, which the application writes itself.
- **26. Each kind of Application is worked on by one party.** Only the responsible Recruiter records
  Hitos and Feedback on, clones or archives an Application to a published Vacante; its Postulante reads
  it, chats and takes its EvaluacionTecnica, whose Hitos the application records, whoever caused them. On an
  Application to a Vacante externa the Postulante does all of it.
- **27. A CvVersion's name, cover letter and file are frozen from its first Application** (RF07).
  Changing them takes a new CvVersion.
- **28. Only the documents under `docs/` may be written in Spanish.** The team and the course read them, so they
  count as product content (ADR-0024, ADR-0105). Elsewhere S20 applies unchanged; the product's own text and the
  spec's names (ADR-0101) are not documents and keep their language.
- **29. A Feedback hangs from one `RRHH` or `Entrevista Técnica` Hito,** at most one per Hito, and never changes
  once written (RF04). An archived Application takes none.
- **30. What the product says to a person is in Spanish:** its screens, emails and error messages (ADR-0024).
- **31. A Postulante reads the outcome of an EvaluacionTecnica, never its key.** They get the score, the verdict
  and each ResultadoTecnologia. Which OpcionRespuesta is correct, the rubrics and the `observaciones` of a
  CorreccionManual never reach them, neither during the attempt nor after the verdict.
- **32. A closed Application holds no unfinished EvaluacionTecnica and admits no new one.** Archiving it, or
  reaching `Oferta` or `Rechazado`, cancels the unfinished one without a verdict. Reopening it never revives a
  cancelled one.
- **33. Evaluation cardinalities.** `PlantillaTest 1—0..* Pregunta`; `PreguntaOpcionMultiple 1—0..* OpcionRespuesta`;
  `Application 1—0..* EvaluacionTecnica`, only on a published Vacante; `PlantillaTest 1—0..* EvaluacionTecnica`;
  `EvaluacionTecnica 1—0..1 Recordatorio`;
  `EvaluacionTecnica 1—0..* RespuestaCandidato`, at most one per Pregunta;
  `RespuestaCandidato 1—0..1 CorreccionManual`. An
  active PlantillaTest has at least one Pregunta, and each multiple-choice one at least two options. A template family
  has at most one active version, and no two of its versions share a number.
