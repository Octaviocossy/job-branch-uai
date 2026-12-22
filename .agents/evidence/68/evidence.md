# Evidence — #68

> Captured: 2026-12-22
> Expected evidence: announced in the issue

## UI

Not applicable

## Backend

### The demo data of the seed: four templates and four evaluations

- Test: `src/database/seed-evaluaciones.spec.ts` (12 tests) — `pnpm --filter api exec vitest run -c vitest.config.ts src/database/seed-evaluaciones.spec.ts --reporter=verbose` — passed
- The seed itself was not run against a database (the issue forbids it), so the writes `seed.ts` makes are only type-checked.
- Returned:

  ```
  ✓ plantillasDemo > builds four templates: an archived version and its active successor, another active one and a draft
  ✓ plantillasDemo > gives the published ones their questions, adding up to 100 points approved with 60
  ✓ plantillasDemo > builds only templates the API would accept as saved
  ✓ plantillasDemo > leaves the Docker draft unfinished, so that publishing it is refused
  ✓ evaluacionesDemo > leaves one evaluation in each state of the demo
  ✓ evaluacionesDemo > gives the one waiting three days to be taken
  ✓ evaluacionesDemo > approves the Backend one and leaves Node.js below the cut
  ✓ evaluacionesDemo > leaves exactly one code item to score on the one under review
  ✓ evaluacionesDemo > dates nothing in the future, deadlines aside
  ✓ evaluacionesDemo > asks for the Hitos whose instants the seed records
  ✓ evaluacionesDemo > gives each Hito of a branch a day of its own, so that the timeline keeps their order
  ✓ evaluacionesDemo > leaves the Backend branch quiet for more than the warning period, which the follow-up demo needs
  Test Files  1 passed (1)
       Tests  12 passed (12)
  ```

## Database

Not applicable
