# Spec: Iteration 2 — technical evaluations module

> Status: **settled**
> Created: 2026-12-21
> Grilled: 2026-12-21 — 4 rounds shared with iteration 1; 7 decisions + 12 derived consequences here
> Suggested next: /spec-breakdown, once iteration 1 is merged

## Goal

Build the document's iteration D (RF21–RF25, CU-21 to CU-25), of which no code exists: a Recruiter
keeps a bank of tests and assigns one to a branch, the Postulante takes it against the server's
clock, it is corrected automatically and by hand, and its result feeds the skill gap, the heatmap
and the ROI. The governing document is UAI *Ingeniería de Software*, Evaluación Final, v8.0 of
2026-09-27 (102 pages).

**Prerequisite:** `.agents/specs/2026-12-21-iteration-1-core-gaps.md`. Assigning and correcting need
the branch's responsible Recruiter, Hitos with type and issuer, and archiving as a flag.

## Settled Decisions

| # | Decision | Chosen | Rationale |
|---|----------|--------|-----------|
| 1 | What if `fechaLimite` passes while the Postulante is taking the test? | What was answered is delivered. `Vencida` is only for a test never started | RF23 and RF_Core_23 rules 4 and 5, over RN-06; no saved work is lost |
| 2 | How are the states of EvaluacionTecnica modelled? | State pattern: one class per state, each with the transitions it allows | Mirrors 14.4 almost one to one; adds classes 19.20 does not draw, as the Factory did |
| 3 | How does PlantillaTest express Borrador, Activa and Archivada? | `activa` plus a publication date: unpublished is Borrador, published and inactive is Archivada | Keeps 19.20's attribute and still shows prototype 16.10's three states |
| 4 | How does a result adjust the ROI? | A branch with an approved evaluation counts as an interview obtained, once per branch; if it already had one, the impact is zero | Keeps the formula interviews ÷ applications, never exceeds 100% |
| 5 | What is the approval cut per technology? | The template's own proportion: a template approved with 60 of 100 needs 60% in each technology | Adds no data and reproduces the numbers of prototype 16.14 |
| 6 | What if a branch is archived with an unfinished evaluation? | The evaluation is archived with it and cancelled: no verdict, no effect on metrics | The user's choice, for the Recruiter's convenience; adds transitions 14.4 lacks |
| 7 | How are the Postulante and the evaluator notified? | Recordatorio for the deadline, plus menu counters: tests to take, corrections pending | Same mechanism as iteration 1 |
| 8 | Derived: which names does the code use? | The document's: `PlantillaTest`, `Pregunta`, `PreguntaOpcionMultiple`, `PreguntaCodigo`, `OpcionRespuesta`, `EvaluacionTecnica`, `RespuestaCandidato`, `CorreccionManual`, `ResultadoTecnologia`, `CatalogoPlantillas`, `RepositorioEvaluaciones`, `RepositorioResultados` | The user's stated preference for literal names |
| 9 | Derived: who owns a template? | Nobody: one bank shared by every Recruiter | 20.2 gives PlantillaTest no owner |
| 10 | Derived: when can a template be published and edited? | Published with at least one Pregunta and a cut no higher than its total; multiple choice needs two or more options and exactly one correct; code needs language and rubric. Once assigned it is never edited, only derived into a new version | RF_Core_21 rules 1–5 |
| 11 | Derived: which templates are offered when assigning? | Active ones that share at least one technology with the Vacante, ignoring case | RF_Core_22 step 3 |
| 12 | Derived: what does assigning check? | Active branch, active template, `fechaLimite` in the future, and no `Asignada` or `EnCurso` evaluation of the same template on that branch | RF_Core_22 rules 1–4 |
| 13 | Derived: how is time controlled? | The server computes the remaining time from `fechaInicio`; every answer is saved as entered; a job closes overdue tests every minute, and opening one checks it too. Coming back resumes the attempt | RF_Core_23 rules 2–4, CU-23 flow C |
| 14 | Derived: is code executed? | No. The Recruiter scores it against the rubric, between zero and the question's score | RF_Core_24 rules 2 and 3 |
| 15 | Derived: who corrects? | The branch's responsible Recruiter; when the branch is reassigned, pending corrections go to the new one. The CorreccionManual records who scored | RF_Core_22 rule 3, RF_Core_24 rule 4 |
| 16 | Derived: do evaluations move the branch? | No. Assigned, delivered, corrected and expired are Hitos with their own type that keep the branch's status | 19.16–19.19 register a Hito and never advance the state |
| 17 | Derived: what triggers the analytics? | A domain event when the evaluation reaches `Corregida`. Points are grouped by each Pregunta's technology into ResultadoTecnologia rows; with no technology declared, only the overall score is kept, with a warning | RF_Core_25 rules 1 and 2, flow A |
| 18 | Derived: which evidence wins in the skill gap? | A measured result over the inference from rejections; among several results for one technology, the most recent | RF_Core_25 rule 4 |
| 19 | Derived: what happens on reactivating a branch? | Its cancelled evaluation stays archived; a new one is assigned if needed | An attempt is unique (RF_Core_23 rule 1) |

## Lifecycle

Fig. 14.4 with decisions 1 and 6 applied:

```
Asignada → EnCurso → Entregada → CorreccionAutomatica → PendienteRevision → Corregida
CorreccionAutomatica → Corregida       (no code items)
EnCurso → Entregada                    (delivered, time run out, or fechaLimite passed)
Asignada → Vencida                     (fechaLimite passed, never started)
any state → Archivada                  (together with its branch; no verdict before Corregida)
```

`Corregida` carries the verdict, Aprobada or Desaprobada, as `aprobada`.

## Facts the Breakdown Needs

- **No precedent for State.** The code has no transition table or state class; the Application guard
  is a function in `add-hito.use-case.ts`.
- **Scheduled jobs** already have their module (`ScheduleModule.forRoot()` in `app.module.ts`) and one
  example, the daily backup.
- **Events** use `EventEmitter2`, emitted after persistence; today's three listeners only log.
- **Permissions**: the catalog has no evaluation Accion. Every endpoint needs its own (invariant 10),
  grouped so that the bank, assigning and correcting reach the Recruiter, and taking a test and
  seeing its result reach the Postulante. §12.4.1 gives the Postulante only the leaf for taking it;
  the result needs its own because every endpoint does. Whose evaluation it is belongs to the use case
  (invariant 15).
- **Technologies are free text** in Vacantes and will be in Preguntas; no catalog exists.
- **Analytics is computed on read** from pure functions over branch rows; its outputs have no field
  for a measured result or its source.
- **Backups list tables by hand**, so the new ones must be added there.

## Errata for the Document

- **RN-06 and fig. 14.4** discard an attempt when `fechaLimite` passes during `EnCurso`, against RF23
  and RF_Core_23 rule 4 (decision 1).
- **Fig. 14.4** archives only from `Corregida` and `Vencida`; it lacks archiving a branch with an
  unfinished evaluation (decision 6).
- **19.20 and 20.2, PlantillaTest**: no publication date, though 16.10 shows three states.
- **19.20 and 20.2** link an evaluation to one HitoProceso, while CU-22 to CU-24 register one per
  event.
- **20.2** lacks `plantillaCodigo`, which 19.20 gives PreguntaCodigo, and a link from the evaluation
  to its Postulante, which 19.20 draws; the code reaches the Postulante through the branch.
- **19.16** calls `buscarVigentesPorRama`, absent from RepositorioEvaluaciones in 19.20.
- **§12.4** names an approval threshold per technology that no figure models (decision 5).
- **RF25** adjusts the ROI without giving a formula (decision 4).
- **Fig. 16.14** marks Node and API REST as "parciales", a category with no rule, though the same
  screen lists Node as a gap and API REST as approved.

## Explicitly Out of Scope

- Executing or automatically grading code.
- Recalification after a verdict, and a second attempt.
- Configurable cuts per technology.
- Proctoring, question randomisation and question banks independent of a template.
- A technology catalog or synonyms.
- Email, push, or a stored notification inbox.

## Glossary Changes

Written during this session:

- `.agents/ubiquitous-language.md` — new area **Technical evaluations** (PlantillaTest, Pregunta,
  EvaluacionTecnica, RespuestaCandidato, CorreccionManual, ResultadoTecnologia) and the lifecycle of
  EvaluacionTecnica.
- `.agents/ubiquitous-language-invariants.md` — invariants 18, 19 and 20.

Left to the slices that build it: replacing "SPEC 19.20" with the real type of each term, dropping
"not built yet" from the area, adding the module's cardinalities to the invariants, and its events
to **Domain events**.

## ADRs Raised

None for this iteration. ADR-0101 governs its precedence between figures.

## Residual Unknowns

Not put to the user. Each names what happens if nobody decides otherwise.

- **Is EstadisticaUsuario persisted?** 20.2 gives ResultadoTecnologia a foreign key to it, but the code
  computes those metrics on read. Default: they stay computed, and ResultadoTecnologia is reached
  through its evaluation.
- **When does the Postulante see the correct answers?** The document shows only the result per
  technology. Default: they never see which option was correct.
