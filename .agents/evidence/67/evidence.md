# Evidence — #67

> Captured: 2026-12-22
> Expected evidence: announced in the issue

## UI

Not captured — needs migrations `0017_plantillas_test` to `0024_resultados_tecnologia`, which the recipe never applies (the issue announces no screenshot). The screens are covered by `apps/web/features/analytics/analytics-view.test.tsx`, `apps/web/features/evaluaciones/resultado-view.test.tsx` and `apps/web/features/profiles/profiles-view.test.tsx` (3 files, 26 tests, passed).

## Backend

The returns below were printed by a throwaway spec, not committed, over two branches of one CV version: `a`, rejected, asking for React and Java, whose Feedback names `node.js`; and `b`, with no interview Hito, whose approved evaluation measured React passed and Node.js failed.

### An approved evaluation counts as an interview in the ROI

- Test: `foldProfileRoi > counts an approved evaluation as the interview of a branch that had none` — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/analytics/application/analytics.folds.spec.ts src/modules/evaluaciones/application/use-cases/resultados.use-cases.spec.ts` — passed (2 files, 52 tests)
- Returned:

  ```
  roi [{"cvVersionId":"cv-1","cvVersion":"v1","postulante":"Ana","applications":2,"interviews":1,"roi":0.5}]
  stats {"roiGlobal":0.5,"gapHabilidades":["node.js","Java"]}
  ```

### The heatmap counts tests approved and failed

- Test: `foldTechHeatmap > adds the tests approved and failed, one per result, and keeps the numbers and order of the processes` and `puts a technology seen only in tests last, with no application` — same command — passed
- Returned:

  ```
  heatmap {"technology":"React","applications":1,"rejections":1,"advances":0,"testsPassed":1,"testsFailed":0}
  heatmap {"technology":"Java","applications":1,"rejections":1,"advances":0,"testsPassed":0,"testsFailed":0}
  heatmap {"technology":"Node.js","testsPassed":0,"testsFailed":1,"applications":0,"rejections":0,"advances":0}
  ```

### A measured result wins in the skill gap

- Test: `foldSkillGaps with measured results` (6 cases) — same command — passed
- Returned (React, inferred from the rejection, is gone because it was approved):

  ```
  gap {"skill":"node.js","missingCount":2,"measured":true}
  gap {"skill":"Java","missingCount":1,"measured":false}
  ```

### The Postulante reads the impact on the ROI, the Recruiter does not

- Test: `VerResultadoUseCase > tells the Postulante what the ROI of the profile is with and without it` (4 cases) and `tells the Recruiter no impact, and does not even read the profile's ROI` — same command — passed
- Returned by `impacto` (profile of 4 applications whose one interview is this branch, thanks to this approved evaluation):

  ```
  impacto postulante {"perfil":"v2.1 — React","antes":0,"despues":0.25}
  impacto recruiter null
  ```

### Analítica and Perfiles CV count the same interviews

Not captured — only SQL can show it, and `test:int` was not run (headless limit of the issue). `drizzle-cv-version.repository.int.spec.ts`, `drizzle-analytics-read.repository.int.spec.ts`, `evaluaciones.int.spec.ts` and `evaluaciones.e2e-spec.ts` were written or updated but not run; a person runs them before the epic merges. The generated SQL was read with a fake client and no database: every correlated column keeps its table's name, in the analytics selection and in both `where` clauses.

## Database

Not applicable
