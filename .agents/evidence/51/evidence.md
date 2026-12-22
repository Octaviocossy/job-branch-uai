# Evidence — #51

> Captured: 2026-12-22
> Expected evidence: announced in issue #51

## UI

Not captured — needs migration 0010_hito_audit (and 0011 to 0016 after it). The API was not started: starting it would also change the shared permission catalog. These component tests stand in until a person looks at the screens after the epic; all of them passed (`pnpm --filter web exec vitest run features/followup features/dashboard features/branches/branches-view.test.tsx --reporter=verbose`, 26 tests).

`/followup`, the screen announced for the Recruiter:

- `FollowupView > shows the thresholds the API applies, with no selector`
- `FollowupView > fills the Recruiter's templates for the Postulante of a published branch, and links to their chat`
- `FollowupView > writes for the branch picked, with the Postulante's templates and the text to copy when there is no email`
- `FollowupView > opens the filled template in the mail program`
- `FollowupView > offers no template when there is nothing to follow up`

`/`, the dashboard:

- `DashboardView > shows the longest wait first, in the rows and in each column, even when the API returns it last`
- `DashboardView > counts active processes and offers, and takes the ghosting risk from the follow-up list`
- `DashboardView > puts a process that is over after the ones still waiting`
- `DashboardView > points a Postulante without active processes to the vacancies`
- `DashboardView > tells a Recruiter without active processes that none is in their charge`

`/branches`:

- `BranchesView > says how long a branch has waited only when the follow-up lists it past the warning period`

## Backend

The returns below come from a throwaway spec, deleted after the capture, that ran the three real use cases with an in-memory double for the repository, made-up data, thresholds 7 and 15, and the clock at 2026-12-22. No database and no HTTP route took part. The four named spec files passed, 37 tests: `pnpm --filter api exec vitest run -c vitest.config.ts <spec> --reporter=verbose`.

### Listing writes nothing (`GET /followup`)

- Test: `ListFollowupsUseCase > writes nothing, not even for a branch that has waited past the thresholds` (`list-followups.use-case.spec.ts`, 6 tests) — passed
- Returned (branch id, days waited, urgency), then the writes the repository had received:

  ```
  list before: {"items":[["waiting-21d",21,"critical"],["waiting-8d",8,"warn"],["moved-3d",3,"ok"]],"summary":{"critical":1,"warn":1,"ok":1}}
  writes after listing: 0
  ```

### One event per waiting branch (daily job)

- Test: `GenerarRecordatoriosDiariosUseCase` (`generar-recordatorios-diarios.use-case.spec.ts`, 9 tests, among them `goes on with the next branches after one fails`) — passed
- Returned (the payloads emitted over the same three branches; `moved-3d` raises none):

  ```
  [{"ramaId":"waiting-21d","usuarioId":"postulante","recruiterUsuarioId":"recruiter","lastUpdated":"2026-12-01","diasInactividad":21},
   {"ramaId":"waiting-8d","usuarioId":"postulante","recruiterUsuarioId":"recruiter","lastUpdated":"2026-12-14","diasInactividad":8}]
  ```

### "Hecho" (`POST /followup/:ramaId/done`)

- Test: `MarkFollowupDoneUseCase` (`mark-followup-done.use-case.spec.ts`, 6 tests) — passed
- Returned (the route answers 404 for `null`):

  ```
  by the Postulante of a published branch: null
  by its Recruiter: {"id":"rec-waiting-8d","ramaId":"waiting-8d","fechaVencimiento":"2026-12-22","diasInactividad":8,"estado":"resuelto"}
  list after: {"items":[["waiting-21d",21,"critical"],["moved-3d",3,"ok"]],"summary":{"critical":1,"warn":0,"ok":1}}
  ```

### Silence lasts one warning period

- Test: `estaSilenciada` (`followup.utils.spec.ts`, 16 tests) and the job's `it.each` over days 8, 14 and 15 — passed
- Returned (the branches listed after `waiting-8d` was resolved on 2026-12-22, its 8th day):

  ```
  2026-12-28, day 14: ["waiting-21d","moved-3d"]
  2026-12-29, day 15: ["waiting-21d","waiting-8d","moved-3d"]
  ```

## Database

Not applicable
