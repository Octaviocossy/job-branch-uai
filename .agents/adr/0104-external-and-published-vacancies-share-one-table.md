# External and published vacancies share one table

A Postulante has always been able to track an application to a job found elsewhere by typing it in,
which creates a `vacantes` row. Iteration 2 adds vacancies that a Recruiter publishes, with an
owner, a lifecycle and subscribers. Both kinds stay in `vacantes`, told apart by
`recruiter_usuario_id`: null means external, and then `estado` is null too (a check constraint ties
the two). An Application therefore always references one Vacante.

## Considered Options

- **Two tables.** Each kind would have only its own columns, but every Application would need two
  nullable references, and every query over applications would join both.
- **Backfill the old rows as `Publicada` or `Cerrada`.** Rejected: they have no Recruiter, so nobody
  could manage them, and the rule that only a published vacancy admits applications would then
  forbid the external search the product keeps on purpose.

## Consequences

The domain class `Vacante` represents only a published vacancy; a query for published ones must
filter on `recruiter_usuario_id` or `estado`. A hand-typed Application always creates its own
external row and never attaches to a published vacancy that happens to look the same.

Who works on an Application depends on which kind it is (invariant 26): the responsible Recruiter
on a published one, the Postulante on an external one. The analytics and the follow-up therefore
filter by `recruiter_usuario_id`.
