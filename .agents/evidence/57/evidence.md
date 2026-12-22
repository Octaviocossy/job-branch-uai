# Evidence — #57

> Captured: 2026-12-22
> Expected evidence: none announced — chosen from the diff

## UI

### 01-analytics-and-menu.png

- URL: `/analytics`, signed in as the seeded demo Postulante, against the local development database
- Shows: the sidebar with every section a Postulante may open, and the top of the technology heatmap. The capture does not reach the bottom of the chart
- Covers: the shared "may open this route" rule (review of #56). The item "the analytics chart scrolls at 1280 px" (#52) did not reproduce, and the reason is in the code rather than in this picture: the heatmap keeps at most 10 technologies, 720 px of minimum width in a card of about 960 px

![Analytics screen with the full menu and the heatmap](01-analytics-and-menu.png)

The translated error and form validation messages, and the day counts after 21:00, were not captured: they need a failing request, a submitted form or a given time of day, and the capture script only loads a URL. The unit tests below cover them.

## Backend

### A branch write that loses a race answers 409

- Test: `says the branch was archived…`, `refuses, and emits nothing, when the branch changed…`, `refuses, and emits nothing, when someone else reactivated…` — `pnpm --filter api test` — passed
- Returned: `POSTULACION_ARCHIVADA`, `POSTULACION_MODIFICADA` and `POSTULACION_ACTIVA`, with no event emitted

### A reassignment names the predecessor it replaces

- Test: `writes nothing when the Recruiter it replaces is no longer the responsible one` — `pnpm --filter api test:int` — passed
- Returned: `null`; the branch keeps the Recruiter of the first reassignment

### A frozen CV field is not written once an Application uses the version

- Test: `writes neither the name nor the file once an Application uses the version…` and `waits for an Application being opened at the same time, and then writes nothing` — `pnpm --filter api test:int` — passed
- Returned: `null` for the name and the file, the new `focus` for the field that is not frozen

### An archived branch takes no Feedback

- Test: `writes no Feedback once the branch is archived` — `pnpm --filter api test:int` — passed
- Returned: `null`; the use case then answers `409 POSTULACION_ARCHIVADA` (unit test)

### Cloning a published branch as an external one

- Test: `refuses to clone a published branch as an external one` — `pnpm --filter api test:e2e` — passed
- Returned: `400`, `codigo: "DESTINO_DE_CLON_INVALIDO"`

### The heatmap counts one technology however it is spelled

- Test: `counts one technology however its name is spelled, and once per branch` — `pnpm --filter api test` — passed
- Returned:

  ```
  [{ technology: "React", applications: 2, rejections: 2, advances: 0 }]
  ```

### Days without an update count by the date in Argentina

- Test: `counts by the date in Argentina, where it is still the 10th at 01:00 UTC of the 11th` — `pnpm --filter api test` — passed

### The web counts days on the calendar the API writes them in

- Test: `counts whole days, and none for a date written today in Argentina after 21:00` — `pnpm --filter web test` — passed
- Returned: `0` for the 22nd seen at 00:30 UTC of the 23rd, `3` for the 19th

### A schema without a message of its own answers in Spanish

- Test: `is Spanish for a schema that names no message` — `pnpm --filter @repo/models test` — passed
- Returned by the built package: `Ingresá un email válido`, `Ingresá tu contraseña` for the sign-in schema

### Acceptance checks

```
format:check, lint, check-types, build: exit 0 (lint: 1 warning in web, in a file this change does not touch)
test: @repo/models 253, api 652, web 284 passed
test:int: 153 passed
test:e2e: 147 passed
```

The HTTP tier is intermittent, here and on `main`: it failed 2 of 8 runs on `main` without this change (a `404` where `200` was expected, and a failed `TRUNCATE`), and 2 of the runs on this branch, each time in a different test.

## Database

Not applicable: no schema change. `0011_hito_drop_note.sql` only gains a comment.

## Left out

The item about `build-corpus-pack.sh` is not fixed. The script belongs to the scaffold: a project edit would diverge from upstream and be marked as a conflict by the next sync (ADR-0019).
