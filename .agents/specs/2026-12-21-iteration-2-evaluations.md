# Spec: Iteration 2 — technical evaluations module

> Status: **settled**
> Created: 2026-12-21
> Grilled: 2026-12-21 — 4 rounds shared with iteration 1; 7 decisions + 12 derived consequences here
> Amended: 2026-12-22 — 2 more rounds, 12 decisions, after iteration 1, publications and notifications
> reached `main`; the user confirmed the derived rows too. The plan review of the breakdown added decision 34
> and four errata
> Suggested next: /spec-breakdown

## Goal

Build the document's iteration D (RF21–RF25, CU-21 to CU-25), of which no code exists: a Recruiter
keeps a bank of tests and assigns one to a branch, the Postulante takes it against the server's
clock, it is corrected automatically and by hand, and its result feeds the skill gap, the heatmap
and the ROI. The governing document is UAI *Ingeniería de Software*, Evaluación Final, v8.0 of
2026-09-27 (102 pages).

**What changed on 2026-12-22.** Iteration 1, its prerequisite, is merged. So are a fixed technology
catalog, a notification center with email and a skill gap that also reads Feedback, none of which
this spec knew about. Every row below already reads the amended way; rows 1–19 keep their numbers.

An **open** branch is one neither archived nor in a terminal status (`Oferta`, `Rechazado`); any
other is **closed**. The document's "active" only means not archived.

## Settled Decisions

| # | Decision | Chosen | Rationale |
|---|----------|--------|-----------|
| 1 | What if `fechaLimite` passes while the Postulante is taking the test? | What was answered is delivered. `Vencida` is only for a test never started | RF23 and RF_Core_23 rules 4 and 5, over RN-06; no saved work is lost |
| 2 | How are the states of EvaluacionTecnica modelled? | State pattern: one class per state, each with the transitions it allows | Mirrors 14.4 almost one to one; adds classes 19.20 does not draw, as the Factory did |
| 3 | How does PlantillaTest express Borrador, Activa and Archivada? | `activa` plus a publication date: unpublished is Borrador, published and inactive is Archivada | Keeps 19.20's attribute and still shows prototype 16.10's three states |
| 4 | How does a result adjust the ROI? | A branch with an approved evaluation counts as an interview obtained, once per branch; if it already had one, the impact is zero. The ROI of Analítica and the one of Perfiles CV count it the same way | Keeps the formula interviews ÷ applications, never exceeds 100% |
| 5 | What is the approval cut per technology? | The template's own proportion: a template approved with 60 of 100 needs 60% in each technology | Adds no data and reproduces the numbers of prototype 16.14 |
| 6 | What if a branch is archived with an unfinished evaluation? | The evaluation is archived with it and cancelled: no verdict, no effect on metrics. Decision 22 extends this to every closed branch | The user's choice, for the Recruiter's convenience; adds transitions 14.4 lacks |
| 7 | How are the Postulante and the evaluator notified? Decided again on 2026-12-22 | Through the notification center, with one new type, `EVALUACION_PENDIENTE`, for what waits for the reader: a test to take (assigned, or about to expire) or a correction. `RESULTADO_EVALUACION` is for what ended. No menu counters | Iteration 1 decided afterwards that the menu gets no other counter; one preference per kind of notice |
| 8 | Derived: which names does the code use? | The document's: `PlantillaTest`, `Pregunta`, `PreguntaOpcionMultiple`, `PreguntaCodigo`, `OpcionRespuesta`, `EvaluacionTecnica`, `RespuestaCandidato`, `CorreccionManual`, `ResultadoTecnologia`, `CatalogoPlantillas`, `RepositorioEvaluaciones`, `RepositorioResultados` | The user's stated preference for literal names |
| 9 | Derived: who owns a template? | Nobody: one bank shared by every Recruiter | 20.2 gives PlantillaTest no owner |
| 10 | Derived: when can a template be published and edited? | Published with at least one Pregunta, at least one technology and a cut no higher than its total; multiple choice needs two or more options and exactly one correct; code needs language and rubric. Once assigned it is never edited, only derived into a new version | RF_Core_21 rules 1–5. Without a technology it would match no Vacante and never be offered |
| 11 | Derived: which templates are offered when assigning? | Active ones that share at least one technology with the Vacante | RF_Core_22 step 3; both sides use the catalog, so equality is enough |
| 12 | Derived: what does assigning check? | Open branch, active template, `fechaLimite` in the future, and no `Asignada` or `EnCurso` evaluation of the same template on that branch. The screen asks for confirmation first | RF_Core_22 rules 1–4, with "active" narrowed to open by decision 22 |
| 13 | Derived: how is time controlled? | The server computes the remaining time: the attempt ends at `fechaInicio` plus the duration or at `fechaLimite`, whichever comes first, and the start screen warns when the second cuts the first short. Every answer is saved as entered; a job closes overdue tests every minute, and opening one checks it too. Coming back resumes the attempt | RF_Core_23 rules 2–4, CU-23 flow C |
| 14 | Derived: is code executed? | No. The Recruiter scores it against the rubric, between zero and the question's score | RF_Core_24 rules 2 and 3 |
| 15 | Derived: who corrects? | The branch's responsible Recruiter, read from the branch each time; when the branch is reassigned, pending corrections go to the new one. The CorreccionManual records who scored, and its observations are required | RF_Core_22 rule 3, RF_Core_24 rule 4 |
| 16 | Derived: do evaluations move the branch? | No. Assigned, delivered, corrected and expired are Hitos with their own type that keep the branch's status. Both parties read their text, because the application writes it. They raise no `CAMBIO_ESTADO_RAMA` notice | 19.16–19.19 register a Hito and never advance the state; iteration 1, decision 26 |
| 17 | Derived: what triggers the analytics? | A domain event when the evaluation reaches `Corregida`. Points are grouped by each Pregunta's technology into ResultadoTecnologia rows; with no technology declared, only the overall score is kept, with a warning. Only those rows are stored: the metrics stay computed on read | RF_Core_25 rules 1 and 2, flow A |
| 18 | Which evidence wins in the skill gap? Decided again on 2026-12-22 | A measured result, over a rejection and over a Feedback that names the skill as missing; among several results for one technology, the most recent. It is compared per Postulante, so one candidate's approval never clears another's gap in a Recruiter's analytics. Each gap says whether it is measured | RF_Core_25 rule 4 and §12.4, which sets measured evidence against declared rejection reasons |
| 19 | Derived: what happens on reactivating a branch? | Its cancelled evaluation stays archived; a new one is assigned if needed. Cloning a branch copies no evaluation | An attempt is unique (RF_Core_23 rule 1) |
| 20 | Where do the technologies of a template and its questions come from? | The catalog of the Vacantes, unchanged. The template declares its own; each Pregunta picks one of them or none, and with none it counts only toward the overall score | A free-text "Node" would never match a Vacante's "Node.js"; RF_Core_25 flow A foresees a question without one |
| 21 | Who scores a code item left blank? | The system, with zero. If no code item was answered, the verdict is immediate | There is nothing to assess; departs from RF_Core_24 rule 2 |
| 22 | What if the branch reaches `Oferta` or `Rechazado` with an unfinished evaluation? | It is cancelled, as when archiving, and a closed branch admits no new one | One rule for every closed process; answers still waiting for correction are lost, knowingly |
| 23 | What does the Postulante read of the result? | Score, verdict, result per technology and impact, as in prototype 16.14. Never the observations, the rubric or which option was correct | Iteration 1, decision 26; the bank is shared, so the template must stay usable |
| 24 | Who receives the Recordatorio of the deadline that RF22 requires? | The Postulante, 24 hours before, if the test was not started. It is stored as a Recordatorio tied to the evaluation, apart from the follow-up one | Only the Postulante can act on it; prototype 16.11 names the Recruiter |
| 25 | What happens to the active version when a derived one is published? | It is archived by the same act: one active version per template. Evaluations already assigned keep theirs | Prototype 16.10 shows v2.1 Activa beside v2.0 Archivada |
| 26 | How does a measured result enter the heatmap? | As two counts of its own per technology, tests approved and failed, beside advances and rejections | Keeps apart what was measured and what is inferred; today's numbers do not move |
| 27 | Which texts are encrypted? | The observations of a CorreccionManual. Answers and scores stay in clear | They are an opinion about a person, like a Feedback (ADR-0102) |
| 28 | Can a mistaken assignment be cancelled or its deadline changed? | No. It is taken, it expires or it closes with its branch | The document has no such case |
| 29 | How does the evaluations module learn that a branch closed? | It listens to the branch events; every operation on an evaluation checks that the branch is open, and the job of decision 13 cancels what an event lost | Keeps the lifecycle in one place (ADR-0106) |
| 30 | Derived: which branches can have evaluations? | Published ones. An external branch has no Recruiter to assign or correct | Invariants 16 and 26 |
| 31 | Derived: how are versions numbered and archived? | The server numbers a derived version (v1.0, then v1.1). A Recruiter may also archive a template by hand; an archived one is never activated again, only derived | 19.20's `version` and `clonarVersion()` |
| 32 | Derived: when is the verdict issued? | With code items to score, when the Recruiter chooses to issue it; until then the scores can change. Otherwise, on delivery | Prototype 16.13 has "Guardar borrador" and "Emitir veredicto" |
| 33 | Derived: who gets each notice? | `EVALUACION_PENDIENTE`: the Postulante on assignment and 24 hours before the deadline; the Recruiter when a correction waits. `RESULTADO_EVALUACION`: the Postulante with the verdict; the Recruiter with a verdict they did not issue, and when a test expires | RF_Core_22 step 7, RF_Core_24 step 3, fig. 13.9 |
| 34 | Do an evaluation's Hitos count as activity for the follow-up? | Yes, except "Evaluación vencida" | Assigning, delivering and correcting are someone acting; on an expiry nobody did, so the inactivity goes on |

## Lifecycle

Fig. 14.4 with decisions 1, 6, 21 and 22 applied:

```
Asignada → EnCurso → Entregada → CorreccionAutomatica → PendienteRevision → Corregida
CorreccionAutomatica → Corregida       (no answered code items)
EnCurso → Entregada                    (delivered, time run out, or fechaLimite passed)
Asignada → Vencida                     (fechaLimite passed, never started)
any state → Archivada                  (its branch is archived; no verdict before Corregida)
any unfinished state → Archivada       (its branch reaches Oferta or Rechazado)
```

`Corregida` carries the verdict, Aprobada or Desaprobada, as `aprobada`. An unfinished state is any
before `Corregida` other than `Vencida`.

## Facts the Breakdown Needs

Read in the code on 2026-12-22, at commit `28a9e2e`; no test was run.

- **No precedent for State.** The closest is `Vacante`, whose methods check the current state and whose
  repository updates only if the stored one has not changed. The branch has no domain class.
- **"Open" has no shared guard.** The check is private to `AddHitoUseCase`, so assigning needs its own.
  Writing a Feedback locks its branch `FOR SHARE` so that it cannot be archived meanwhile; issuing a
  verdict needs the same.
- **No method adds an evaluation's Hito.** `addHito` writes the status, takes the caller as author and
  refuses whoever does not manage the branch, which includes the Postulante who delivers. The Hitos of
  archiving and reassigning go through a private helper. The type is plain text in the database, and
  the web timeline prints it as it comes.
- **Events** are emitted after the commit and are not stored. A branch closes through `branch.archived`
  or through `hito.created` with a terminal status.
- **Notifications of origin `Evaluacion` are cancelled today**: `sigueVigente` answers false for them,
  and neither the API nor the web knows where they open. A new type also touches `TIPOS_POR_ROL`, the
  web's label table and the tests that count types; existing accounts get its default preference with
  no migration.
- **Recordatorio.** The follow-up overwrites the latest row of the branch, so it must leave the rows of
  an evaluation alone, and so must "Hecho". The follow-up's daily job cannot send this reminder: on a
  published branch it writes to the Recruiter.
- **Permissions.** The catalog has 77 Acciones and none for evaluations. Tests require exactly one
  endpoint per Accion and assert the total, so slices that add endpoints conflict there. The bank,
  assigning and correcting reach the Recruiter; taking a test and seeing its result reach the
  Postulante. Neither set fits in a group that both roles share, and a new root group needs a migration
  to reach existing accounts, as `0009` and `0013` do. §12.4.1 gives the Postulante only the leaf for
  taking it; the result needs its own because every endpoint does (invariant 10). Whose evaluation it
  is belongs to the use case (invariant 15).
- **Technologies.** `TECNOLOGIAS` in `@repo/models` binds published Vacantes. Branch technologies are
  copied from there, but external branches and Feedback hold free text, so the skill gap must compare
  ignoring case and outer spaces, as it already does.
- **Analytics is computed on read** by pure functions over branch rows. `SkillGap` and `TechHeatmap` have
  no field for a measured result, and tests compare their exact shape. The ROI is computed twice: there
  and, with its own SQL, in `cv-versions` for the Perfiles CV screen.
- **Scheduled jobs.** Four exist; one of them runs every minute and skips a run while the previous one
  is still going. The application assumes a single instance.
- **Backups list tables by hand**, and a unit test fails when one is missing. A table that references
  itself, such as versions pointing at their origin, also needs its rows ordered on restore.
- **The seed** has no template or evaluation; the demo needs some in several states.

## Errata for the Document

- **RN-06 and fig. 14.4** discard an attempt when `fechaLimite` passes during `EnCurso`, against RF23
  and RF_Core_23 rule 4 (decision 1).
- **Fig. 14.4** archives only from `Corregida` and `Vencida`; it lacks closing a branch with an
  unfinished evaluation (decisions 6 and 22).
- **RF_Core_24 rule 2** sends every code item to manual correction, even a blank one (decision 21).
- **RF_Core_25 rule 5 and flow B** foresee a verdict on an archived branch, which cannot happen once
  closing a branch cancels its evaluation.
- **Fig. 16.11** ties the deadline's Recordatorio to the Recruiter (decision 24).
- **19.20 and 20.2, PlantillaTest**: no publication date, though 16.10 shows three states, and no link
  between the versions of one template.
- **19.20 and 20.2** link an evaluation to one HitoProceso, while CU-22 to CU-24 register one per
  event.
- **20.2** lacks `plantillaCodigo`, which 19.20 gives PreguntaCodigo; a link from the evaluation to its
  Postulante, which 19.20 draws, though the code reaches the Postulante through the branch; and a link
  from the Recordatorio to the evaluation.
- **19.16** calls `buscarVigentesPorRama`, absent from RepositorioEvaluaciones in 19.20.
- **20.2** gives a template's technologies a table of their own, PlantillaTecnologia, where 19.20, which governs
  (ADR-0101), draws an attribute.
- **19.20** stores `modalidad` in PlantillaTest, though the mix of its questions already says it: the code computes it.
- **19.20** gives RepositorioResultados a `buscarPorPostulante` with no caller, because the analytics read through their
  own read repository.
- **19.20** draws repositories that save without a lock. `guardar` is `agregar` and `modificar` in the code,
  `buscarVencidas` is `buscarPorCerrar`, and `buscarPendientesRevision` has no caller.
- **§12.4** names an approval threshold per technology that no figure models (decision 5).
- **RF25** adjusts the ROI without giving a formula (decision 4), and RF_Core_25 reclassifies the
  heatmap without saying how (decision 26).
- **Fig. 16.14** marks Node and API REST as "parciales", a category with no rule, though the same
  screen lists Node as a gap and API REST as approved.
- **Figs. 16.10 to 16.14** use technologies outside the catalog: SQL, CSS, API REST, Algoritmos
  (decision 20).

## Explicitly Out of Scope

- Executing or automatically grading code.
- Recalification after a verdict, and a second attempt.
- Cancelling an assigned evaluation or changing its deadline (decision 28).
- Activating an archived template again, and choosing a version's number.
- Configurable cuts per technology.
- Proctoring, question randomisation and question banks independent of a template.
- Adding technologies to the catalog, and synonyms.
- Evaluations on external branches.
- Menu counters, and pushing the test's clock from the server.

## Glossary Changes

Written on 2026-12-21:

- `.agents/ubiquitous-language.md` — new area **Technical evaluations** (PlantillaTest, Pregunta,
  EvaluacionTecnica, RespuestaCandidato, CorreccionManual, ResultadoTecnologia) and the lifecycle of
  EvaluacionTecnica.
- `.agents/ubiquitous-language-invariants.md` — invariants 18, 19 and 20.

Written on 2026-12-22:

- `.agents/ubiquitous-language.md` — **Open Application** added; **Tecnologia**, **PlantillaTest**,
  **Pregunta**, **CorreccionManual**, **ResultadoTecnologia** and the lifecycle follow the decisions
  above; **Accion** no longer claims to be seeded ahead of its endpoint.
- `.agents/ubiquitous-language-invariants.md` — invariants 19, 20 and 25 amended; 31 (a Postulante reads
  the outcome, never the key) and 32 (a closed Application holds no unfinished evaluation) added.

Left to the slices that build it: replacing "SPEC 19.20" with the real type of each term, dropping
"not built yet" from the area, adding the module's cardinalities to the invariants, its events to
**Domain events**, `EVALUACION_PENDIENTE` to **NotificacionTipo**, the evaluation's reminder to
**Recordatorio**, and the measured counts to **Metrics**.

## ADRs Raised

- `.agents/adr/0106-evaluations-react-to-branch-events.md` — Evaluations react to branch events, and a
  sweep covers a lost one

ADR-0102 was extended to the observations of a CorreccionManual. ADR-0101 governs the precedence between
figures.

## Residual Unknowns

Not put to the user. Each names what happens if nobody decides otherwise.

- **A test assigned less than 24 hours before its deadline.** Default: no reminder, because the
  assignment notice has just arrived.
- **A draft nobody wants.** Default: a template never published can be deleted, as a draft Vacante can.
