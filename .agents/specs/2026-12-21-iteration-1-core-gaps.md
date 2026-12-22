# Spec: Iteration 1 — close the gaps of iterations A, B and C

> Status: **settled**
> Created: 2026-12-21
> Grilled: 2026-12-21 — 4 rounds shared with iteration 2; 15 decisions + 9 derived consequences here
> Amended: 2026-12-22 — 2 more rounds, 8 decisions, after publications and notifications reached `main` (PR #43);
> decision 28 comes from the first plan review; decision 29 and the last words of 26 and 27, from the second and the third
> Suggested next: /spec-breakdown

## Goal

Complete what the build lacks from the document's iterations A (core and security), B (pipeline)
and C (analytics and follow-up), so that a Recruiter manages selection processes end to end and a
Postulante applies to vacancies and follows them. The governing document is UAI *Ingeniería de
Software*, Evaluación Final, v8.0 of 2026-09-27 (102 pages). Iteration 2, the evaluations module,
depends on this work: `.agents/specs/2026-12-21-iteration-2-evaluations.md`.

**What changed on 2026-12-22.** PR #43 merged vacancy publication, alerts and notifications
(`.agents/specs/2026-12-21-publications-and-notifications.md`), which settled some questions of this
spec in another way. Where the two disagreed the merged design governs, except for the points the
user decided again; every row below already reads that way. Two kinds of branch exist since then:

- a **published branch**, on a Vacante that a Recruiter published in JobBranch: it has a responsible
  Recruiter;
- an **external branch**, on a Vacante externa that a Postulante typed: it has none.

## Gap List

Found by reading the code against the document. Only the permission audit test was run; the app and
the database were not. The last column says what PR #43 left open.

| # | Missing on 2026-12-21 | Source | On 2026-12-22 |
|---|-----------------------|--------|---------------|
| G1 | No branch has a registered responsible Recruiter: `applications.recruiter_usuario_id` is nullable and no code writes it. A Recruiter cannot pick a candidate, and nobody can reassign | RF02, RF12, CU-02 | The responsible Recruiter is now the publisher. Open: a Recruiter picks a candidate, records work on the branch, and an Administrador reassigns |
| G2 | Vacantes and Empresas have no endpoint, screen or `Cerrada` state; branch creation finds or creates them from free text | RF02 | Publishing is built. Open: a Postulante has no list of the published Vacantes, only a link or an alert leads to one |
| G3 | A Postulante can hold several active branches on one Vacante | RF02 rule 2 | Closed on published Vacantes. An external one is exempt (invariant 17) |
| G4 | Cloning offers no target Vacante: it duplicates the same one, copies the notes and accepts an archived CvVersion | RF07 | Open |
| G5 | A Hito stores no issuer and no time, and a rejection needs no justification | RF08 | The author is stored. Open: server time, event type, required justification |
| G6 | Feedback has an endpoint but no form, no strengths, weaknesses or verdict, no one-per-Hito check, and nothing reads it | RF04 | Open |
| G7 | Archiving asks for no confirmation or reason, and nothing reactivates a branch | RF09 | Open |
| G8 | The dashboard lists the newest first instead of the oldest, and is empty for a Recruiter | CU-06 | Open |
| G9 | Reminders are created only when someone opens `GET /followup`, only for the caller's own branches; there is no scheduled job and no notice | RF05, RF13 | The daily job and its notifications are built. Open: a scope per role, and reads that still write |
| G10 | Archiving overwrites the status, so an archived rejection leaves the heatmap and the skill gap | RF06, RF10 | Open |
| G11 | The Output Profile is not used when creating a branch, and a `borrador` or `archivado` CvVersion is accepted (breaks invariant 7) | RF16 | Applying to a published Vacante preselects the Output Profile and refuses `archivado`. Open: `borrador`, and external branches |
| G12 | CV profiles cannot be archived from the web, unarchived, edited, or have their file viewed | RF01, RF16 | Open |
| G13 | No cover letters, no encryption of CVs and feedback, no mobile layout | RF01, §8 | Open |
| G14 | `backup` and `chat` endpoints carried no Accion, so any logged-in user passed the permission check (invariant 10): closed by PR #38. Still open, in issue #39: chat attachments are served without a session, and the restore deletes `formularios` before `componentes`, which references it | RF15 | Closed by PR #38 and issue #39 |

## Settled Decisions

| # | Decision | Chosen | Rationale |
|---|----------|--------|-----------|
| 1 | Which of the two documents labelled v8.0 governs? | *Evaluación Final* (102 pages), not *Trabajo de Diploma* / Parcial 1 (106 pages) | Named by the user; the other adds RF17–RF20 and RF26–RF30. Publications, alerts and notifications (RF26–RF30) entered on 2026-12-22 through their own spec |
| 2 | What are iterations 1 and 2? | 1 = the document's A + B + C; 2 = D | The document never numbers them |
| 3 | How much coverage? | The demonstrable main flow of each use case with its critical rules; minor alternative flows stay out | The user's choice over literal, exhaustive coverage |
| 4 | Who works on branches? | It depends on the kind of branch. Published: only the responsible Recruiter records Hitos and Feedback, clones and archives; the Postulante applies, reads and chats. External: the Postulante does all of that, because nobody else can | Decided again on 2026-12-22. Reconciles the actors of CU-02, 06–09 with the "Aplicar" button of RF_Core_02 and `aplicarAVacante()` in 19.13 |
| 5 | Who is responsible when a Postulante applies? | The Recruiter who published the Vacante. An external branch has nobody. Assignment by workload is dropped | Invariant 16 as amended by PR #43; the publisher already answers for the Vacante |
| 6 | What happens to the Recruiter contact embedded in each branch? | A published branch shows the responsible Recruiter's account: name, email and a LinkedIn they fill in themselves. An external branch keeps the typed contact, which is the only one it has | Class Recruiter in 18.9; one recruiter per branch |
| 7 | Which Postulantes can a Recruiter pick? | Those with an Output Profile, which the new branch uses, and only for a published Vacante of their own. The CV file opens only on branches assigned to that Recruiter | Choosing an Output Profile is the Postulante's way of presenting themselves |
| 8 | Which states does a Vacante have? | The five of the Vacante lifecycle, managed only by the Recruiter who published it. There is no Empresas screen: the company typed in the Vacante form is enough | PR #43 built them; confirmed on 2026-12-22 |
| 9 | Which of the optional items enter? | Cover letters, encryption of CVs and feedback, mobile layout. Federated login does not | §8 restrictions and RF01 |
| 10 | What happens to the chat, which §3.2 excludes? | Kept and secured | ADR-0103 |
| 11 | Who can use backups, which the document never mentions? | Only the Administrador by default, one Accion per operation; the restore order is fixed. Extended at the plan review of its issue: the restore also revives dates and binary columns, a backup is one snapshot with binary columns in base64, inserts go in batches, uploads are restored before the commit, and errors carry no row values | ADR-0103. Without these a backup may not be restorable, or may expose data |
| 12 | How are users notified? | Through the notification center. The menu gets no other counter | PR #43 built it; a second channel would say the same thing twice |
| 13 | Where is the inactivity period configured? | Two global values in the API's environment, 7 and 15 days by default, read by the daily job and by every screen; the selector on the follow-up screen goes | A server job cannot depend on a per-screen choice; needs no new table |
| 14 | What happens to existing development data? | It is reset with a rewritten seed: Recruiters, Vacantes and branches ready to demonstrate. Nothing is deleted until each developer runs the command. Amended on 2026-12-22: `0010_hito_audit.sql` also backfills existing Hitos and `Archivado` branches, so a database migrated before its reset breaks no invariant; the reset is still expected. | It is example data; converting it costs more than it is worth |
| 15 | How is the work delivered? | G14 first, as its own issue; then one epic per iteration, each with its PR | What is left of G14 (issue #39) is open on `main` now; iteration 2 depends on decision 4 |
| 16 | Derived: what does the Postulante lose? | Every edit of a published branch, and its follow-up. On external branches they keep both | Decision 4. The matrix keeps granting both roles the pipeline Acciones; the use case decides on which branch (invariant 15) |
| 17 | Derived: who reassigns and reactivates? | The Administrador, on a branches screen of their own. Only a published branch is reassigned, because an external one has no responsible Recruiter; either kind is reactivated. The Vacante keeps its publisher | RF_Core_12 rule 4 and RF_Core_09 flow A; confirmed on 2026-12-22 |
| 18 | Derived: is `Archivado` a status? | No. Archiving clears an active flag and keeps the last status; it asks for confirmation and a reason, recorded as a Hito | RF_Core_09's `isActiva`; closes G10 |
| 19 | Derived: what does a Hito record? | The execution date the Recruiter chooses, the server's timestamp, the event type, the observations and the issuer (`SYSTEM` for automatic ones). A rejection requires observations. On a published branch the Postulante sees the stage, the date and who recorded it, never the text | RF_Core_08 and CU-08 |
| 20 | Derived: what does Feedback record? | Technical and cultural scores from 1 to 5, strengths, weaknesses, verdict and missing skills; only on an `RRHH` or `Entrevista Técnica` Hito, one per Hito, locked once saved. On a published branch it is internal to the Recruiter; on an external one the Postulante writes and reads their own | RF_Core_04 and CU-08 |
| 21 | Derived: what does a Recruiter's analytics cover? | The branches assigned to them | CU-10 and CU-11 name "Usuario" as actor |
| 22 | Derived: what exactly is encrypted? | The CV file, the cover letter and the free text of a Feedback. Scores and missing skills stay in clear, because analytics reads them | ADR-0102 |
| 23 | Derived: what is a cover letter? | An optional text on the CvVersion | `cartaPresentacion: String` in 18.9 |
| 24 | Derived: what about the four chat images committed under `apps/api/uploads/chat/`? | Removed from the repository and the folder ignored, within the G14 issue. They stay in git history | Runtime uploads are not source |
| 25 | How does a Postulante find a published Vacante? | On a "Vacantes" screen that lists the published, unexpired ones, with filters by technology, modalidad and seniority, and opens the existing detail | An alert or a shared link was the only way in |
| 26 | What does the Postulante read of what the Recruiter writes? | Nothing: not the observations of any Hito a person wrote for the Recruiter's side, not the reason of a rejection or an archive, not the Feedback. The texts that the application itself writes, such as who became responsible, are for both, whoever caused them. The Recruiter uses the chat to tell them something | The mirror of invariant 25, which hides the Postulante's own notes from the Recruiter; no Recruiter writes the automatic ones |
| 27 | Can a CvVersion be edited once a branch uses it? | Not its name, its cover letter nor its file: the three are frozen from its first branch, and the Postulante creates a new version instead. Focus and technologies, which no branch shows, stay editable | RF07 wants the profile of each process unchanged; the branch reads the three live |
| 28 | What happens to `docs/DOCUMENTACION.md`, written in Spanish? | It is translated into English in the same change that updates it, at the end of the epic. The user manual stays in Spanish | S20; the manual is text for the product's users (ADR-0024) |
| 29 | Which improvements enter without a gap that asks for them? | "Hecho" on the follow-up screen silences the branch for one warning period instead of one day; the follow-up templates depend on the role and open in the user's mail program; "Ver ramas" on a CV profile filters the branches by that version | The last two connect buttons that are on screen and do nothing; without the first, a reminder comes back the next day |

## Facts the Breakdown Needs

- **Permission grants.** `PIPELINE` and `SEGUIMIENTO` are groups shared by Postulante and Recruiter,
  and stay shared: ownership by kind of branch lives in the use case (decision 16). A new Accion
  under an existing group reaches everyone who holds that group. A new root group reaches only
  Personas created afterwards, unless a data migration grants it, as `0009` does.
- **Catalog size.** `catalogo-matriz.spec.ts` and `endpoint-permissions.audit.spec.ts` assert exactly
  63 Acciones; each slice that adds an endpoint moves that number, so parallel slices conflict there.
- **Backups list tables by hand** in `backup-tables.ts`. A completeness test fails when a new table is
  missing from it.
- **Errors.** A refusal the user must read is a typed error with a `codigo`, turned into a response by
  an exception filter; the web shows its message (`getUserMessage()`).
- **Status and Hito are coupled.** `addHito` copies the Hito's status onto the branch, and the web
  timeline indexes `STATUS_CONFIG` by status with no fallback.
- **Archiving notifies once per branch.** The key of that notification names only the branch, so a
  second archive after a reactivation would notify nobody (invariant 24).
- **Follow-up and analytics filter by the branch's Postulante only**, so a Recruiter needs their own
  scope in both.
- **Tests encode behavior this spec reverses**: `drizzle-branch.repository.int.spec.ts` expects a
  clone that copies the notes.

## Errata for the Document

- **§3, §3.2** exclude direct communication with recruiters; the chat stays (ADR-0103).
- **RF_Core_02** calls the initial state "Postulado"; prototypes 16.4 and 16.5 show "Enviado", which
  the code keeps.
- **Fig. 14.1** is captioned RamaAplicacion but draws the lifecycle of a CV version.
- **Fig. 16.5** is captioned as the branch detail with its timeline but shows the branch list.
- **19.13 and 20.1, RamaAplicacion**: no link to a Recruiter except through ListaRamas, while RF12
  requires `id_recruiter` on every branch; no active flag, which RF09 needs.
- **19.13 and 20.1, Vacante**: no state and no `tecnologiasRequeridas`, which RF02 and RF10 need
  (18.9 draws the latter).
- **19.13 and 20.1, HitoProceso**: `fechaHito` is a date and there is no issuer or observations,
  against RF08.
- **19.13 and 20.1, FeedbackPostmortem**: no cultural score, strengths, weaknesses or verdict,
  against RF04 and CU-08.
- **19.13 and 20.1, Recruiter and VersionPerfil**: `linkedin`, `mail` and `cartaPresentacion` appear
  only in 18.9.

## Explicitly Out of Scope

- Federated login with GitHub or Google (RF14).
- The "Pool General de Revisión" and its high-priority notice to the Administrador (RF_Core_12 flow B).
- Push notifications. The inbox and the email copy exist since PR #43.
- A screen to manage Empresas (decision 8).
- A Postulante withdrawing from a published branch: they ask the Recruiter in the chat.
- Account lockout on `intentosFallidos`.
- Report export, date ranges and history.
- Configurable status transitions.
- RF17–RF20, present only in the other v8.0 document. The chat and the publications that `main`
  already has stay as they are.
- Converting existing development data, beyond the backfill in `0010_hito_audit.sql` (decision 14, as amended).

## Glossary Changes

Written during this session:

- `.agents/ubiquitous-language.md` — domain source re-pointed to the governing document;
  **Responsible Recruiter** added; **Vacante** given its two states.
- `.agents/ubiquitous-language-invariants.md` — invariants 16 and 17, both amended on 2026-12-22 by
  `.agents/specs/2026-12-21-publications-and-notifications.md`.

Left to the slice that changes the code, because these rows still describe it:

- **ApplicationStatus**, the Application state machine and invariant 9 lose `Archivado` (decision 18).
- **Recruiter contact** narrows to external branches (decision 6).
- **Hito** and **Feedback** gain their new fields (decisions 19 and 20).
- Invariant 16 gains the reassignment by the Administrador (decision 17), and invariant 25 its mirror
  for the Postulante (decision 26).
- New invariants, appended: who may write on each kind of branch (decision 4), and the frozen
  CvVersion (decision 27).
- **CvVersion**: `archivoCv` no longer holds a cover letter (decision 23).

## ADRs Raised

- `.agents/adr/0102-cv-and-feedback-are-encrypted-by-the-application.md` — CV and feedback are encrypted by the application
- `.agents/adr/0103-chat-and-backups-stay-outside-the-spec.md` — Chat and backups stay although the spec leaves them out

ADR-0101 was edited to cite the governing document.

## Residual Unknowns

Not put to the user. Each names what happens if nobody decides otherwise.

- **Which stage counts as an interview in the ROI.** The code counts only `Entrevista Técnica`;
  prototype 16.4 counts "técnica + RRHH" as interviews. Default: unchanged.
- **What a Recordatorio hangs from.** 19.13 draws it on HitoProceso; the code links it to the branch,
  from which both the last Hito and the Recruiter are reachable. Default: unchanged.
- **The contents of the development databases.** Docker was not running, so none was inspected.
