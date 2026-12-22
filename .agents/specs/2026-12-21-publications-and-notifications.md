# Spec: Publications and Notifications (Iteration 2)

> Status: **settled**
> Created: 2026-12-21
> Grilled: 2026-12-21 — 1 round, 6 decisions
> Suggested next: /planning

## Goal

Implement Iteration 2 of the academic deliverable: recruiters publish vacancies and control their
life cycle, job seekers subscribe to alerts, and every user gets a notification center with
preferences (RF_Core_26–30, CU-26–30).

Source: `docs/Anexo_Final_Rodriguez_Aylen.pdf`, pages 43–71 (untracked in git; the document's
owner has it). Its requirement tables, state diagrams (p. 45–46), prototypes (p. 54–56),
sequences (p. 68–70) and persistence model (p. 71) govern this work, under ADR-0101.

## Settled Decisions

Decisions 1–6 were answered by the user. Decisions 7–16 are the readings adopted where the
document is silent or its figures disagree; they are presented for approval with the plan.

| # | Decision | Chosen | Rationale |
|---|----------|--------|-----------|
| 1 | Do hand-typed Applications survive? | Yes, for external searches. "Only a Publicada vacancy admits ramas" binds vacancies published in JobBranch | Removing them breaks current use |
| 2 | How does a Postulante apply? | A vacancy detail screen with a "Postularme" button. It creates the Application and assigns the publishing recruiter to it | The notification needs a destination; it also gives the chat its second participant |
| 3 | Email channel | Real SMTP through `nodemailer`, received locally by Mailpit in Docker | Demonstrable without real accounts |
| 4 | Event types | Four are emitted; `RESULTADO_EVALUACION` stays in the catalog with no emitter. A daily job raises follow-up reminders: to the recruiter, or to the Postulante when the Application has none | There is no evaluations module |
| 5 | Technology catalog | One fixed list in `@repo/models`, used by vacancies and alerts. Modalidad: Remoto, Híbrido, Presencial. Seniority: Junior, Semi Senior, Senior | Free text would not match |
| 6 | Existing accounts | A one-time migration grants the new permission groups and default preferences | Default roots are handed out only at registration |
| 7 | In-app transport | WebSocket, as the sequence of CU-28 and the activity diagram draw it, with a 60-second poll as fallback. The socket carries only the unread count | The spec draws it; the database stays the source of truth |
| 8 | What a recruiter sees of an Application | Everything except the Postulante's private `notes` and `salary`, and the `note` and `observaciones` of each Hito the Postulante wrote | Until now no Application ever had a recruiter, so these private fields were never exposed |
| 9 | Applying twice | One non-archived Application per Postulante and published vacancy; a second attempt answers 409 | Guards against double submission |
| 10 | Cloning an Application to a published vacancy | Follows the same rules as applying, and only its owner may do it | A clone is a new RamaAplicacion (RF_Core_26 rule 3) |
| 11 | Editing a vacancy | Only in Borrador | The prototype offers "Editar" only there |
| 12 | Expiry date | The last day on which the vacancy admits applications, in Argentina time; it is Vencida from the next day | Prototype: "Recibe postulaciones hasta el 30 oct" |
| 13 | Where the alert count comes from | `suscripcion_coincidencias`, the persisted form of the class diagram's `Suscripcion.coincidencias` | The prototype shows "4 vacantes notificadas" per alert; the persistence model has no table for it |
| 14 | Reminder frequency | One notification per inactivity period: a new one needs a new Hito first | RF_Core_28 rule 5, no duplicates |
| 15 | Two alerts of one Postulante match one vacancy | One notification; both alerts count it | RF_Core_28 rule 5 |
| 16 | `Gestor*` classes of the sequences | Their operations become use cases, one class each. Entities, repositories, `ServicioNotificaciones` and the strategies keep the spec's names | `use-case-based-architecture.md` allows no multi-action service |

## Explicitly Out of Scope

- The evaluations module, and any emission of `RESULTADO_EVALUACION`.
- A public vacancy board or search. A Postulante reaches a vacancy from a notification; the alert
  form shows only how many published ones match.
- Notifying the recruiter that somebody applied: the closed catalog has no such type. The count
  is on "Mis Publicaciones".
- Notifications for the Administrador: the actors of CU-29 and CU-30 are Postulante and Recruiter.
- Unauthenticated static serving of `/uploads`, found while reading the code: a separate fix.

## Glossary Changes

The terms, events and invariants 17 and 21–25 listed in the 2026-12-22 row of `.agents/ubiquitous-language-changelog.md`.

## ADRs Raised

- `.agents/adr/0104-external-and-published-vacancies-share-one-table.md` — External and published vacancies share one table

## Errata for the document

- The PlantUML link on p. 70 is cut off inside class `Recordatorio`, and the figure is not
  legible at its embedded resolution, so the notification classes were read from p. 67–71.
- The state diagram's rule for `publicar()` omits modalidad and seniority, which RF_Core_26
  rule 1 requires. RF_Core_26 governs.
- `fechaVencimiento` is a DateTime in the class diagram, a Date in p. 67 and p. 71. A date is used.
- The domain diagram gives every Vacante an Empresa, but RF_Core_26 flow A saves an incomplete
  Borrador. A Borrador may have none; every other state requires it.
- The persistence model omits `fechaCierre`, which the class diagram has. It is persisted.
- The sequence of CU-28 draws email and in-app as alternatives; RF_Core_28 rule 3 makes in-app
  mandatory and email additional. RF_Core_28 governs.

## Residual Unknowns

None.
