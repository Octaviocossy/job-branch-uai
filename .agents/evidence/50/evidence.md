# Evidence — #50

> Captured: 2026-12-22
> Expected evidence: announced in issue #50

## UI

Not captured — needs migration 0015_feedback_fields (and 0016_feedback_drop_comentarios). The API was not started: starting it would also change the shared permission catalog. These component tests stand in until a person looks at the screens after the epic; all of them passed (`pnpm --filter web test`, 265 tests).

`/branches/<id>`, the Feedback form and its two buttons:

- `BranchDetailView by kind of branch > offers a Feedback on the interviews only, to whoever manages the branch`
- `BranchDetailView by kind of branch > offers only to read the Feedback a Hito already has`
- `BranchDetailView by kind of branch > offers no Feedback button to the Postulante of a published branch`
- `FeedbackDialog > saves the scores, the texts and the missing skills as a list, then closes`
- `FeedbackDialog > shows why a score of 6 is wrong and sends nothing`
- `FeedbackDialog > warns that it cannot be changed, and on a published branch that the candidate does not see it`
- `FeedbackDialog > shows a saved Feedback as text, with nothing to submit`

`/analytics`:

- `AnalyticsView > speaks to a Recruiter of the processes they run, and says whose each profile is`
- `AnalyticsView > speaks to a Postulante of their own search`
- `AnalyticsView > says why there is nothing to show yet`

## Backend

The returns below come from a throwaway spec, deleted after the capture, that ran the real use case and folds with an in-memory double for the repository and made-up data. No database and no HTTP route took part. The three named spec files passed, 35 tests: `pnpm --filter api exec vitest run -c vitest.config.ts <spec> --reporter=verbose`.

### Recording a Feedback (`POST /branches/:id/hitos/:hitoId/feedback`)

- Test: `AddFeedbackUseCase` (`add-feedback.use-case.spec.ts`) — passed
- Returned (the route answers 404 for `null`, and 409 for a refusal):

  ```
  RRHH hito: {"id":"f1","hitoId":"h1","scoreTecnico":4,"scoreCultura":5,"fortalezas":"Buen React.","debilidades":"Falta Java.","veredicto":"Avanza.","habilidadesFaltantes":["Java"],"fechaEntrevista":"2024-05-05","tipoEntrevista":"RRHH"}
  Oferta hito: {"codigo":"HITO_NO_EVALUABLE","message":"Solo las entrevistas de RRHH y técnicas llevan feedback."}
  archived branch: {"codigo":"POSTULACION_ARCHIVADA","message":"Esta postulación está archivada."}
  not the caller's to manage: null
  ```

### Folded analytics (`GET /analytics/overview`)

- Test: `foldSkillGaps`, `foldProfileRoi` and `foldTechHeatmap` (`analytics.folds.spec.ts`) — passed
- Returned for two branches: a rejected one with technology `React `, whose Feedback names `Kubernetes` and `react`, and an open one with technology `Go`, whose Feedback names `kubernetes `:

  ```
  foldSkillGaps: [{"skill":"Kubernetes","missingCount":2},{"skill":"react","missingCount":1}]
  foldProfileRoi: [{"cvVersionId":"cv1","cvVersion":"v1","postulante":"Persona Demo","applications":2,"interviews":1,"roi":0.5}]
  foldTechHeatmap: [{"technology":"React ","applications":1,"rejections":1,"advances":0}]
  ```

Not observed: the HTTP routes and the SQL, so neither the encryption at rest nor whose rows each query returns was seen running. The adapter and end-to-end tests for both are written and were not run; they are to run before the epic is merged. The seed was type-checked but not run.

## Database

```mermaid
erDiagram
  hitos ||--o| feedback : "has at most one"
  feedback {
    uuid id PK
    uuid hito_id FK "changed: now unique"
    date fecha_entrevista
    text tipo_entrevista
    integer score_tecnico
    integer score_cultura
    text comentarios "dropped"
    text fortalezas "added"
    text debilidades "added"
    text veredicto "added"
    text_array habilidades_faltantes
  }
```

- Not in the diagram: the unique constraint `feedback_hito_id_unique`, added. The application encrypts `fortalezas`, `debilidades` and `veredicto`.
- Totals: Tables 20→20 · columns 146→148 · indexes 5→5 · unique constraints 8→9
