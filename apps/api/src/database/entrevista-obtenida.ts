import { type SQL, sql } from "drizzle-orm";
import { applications, evaluacionesTecnicas, hitos } from "./schema/index";

/**
 * A condition on `applications`: the branch obtained an interview, because it has a Hito with status `Entrevista Técnica`
 * or an approved evaluation (RF25, invariant 20). Every ROI counts with it, so that no two screens can disagree; with
 * `sinEvaluacionId` it says whether the branch would still count without that one.
 *
 * Keep it in a `where`, or in the selection of a query with joins: in the selection of a query without them Drizzle drops
 * the table's name from the columns, and `${applications.id}` would read the `id` of the subquery's own table.
 */
export function entrevistaObtenida(sinEvaluacionId?: string): SQL<boolean> {
  const otra = sinEvaluacionId === undefined ? sql`` : sql` and ${evaluacionesTecnicas.id} <> ${sinEvaluacionId}`;

  return sql<boolean>`(exists (select 1 from ${hitos} where ${hitos.ramaId} = ${applications.id} and ${hitos.status} = 'Entrevista Técnica')
    or exists (select 1 from ${evaluacionesTecnicas} where ${evaluacionesTecnicas.ramaId} = ${applications.id} and ${evaluacionesTecnicas.aprobada}${otra}))`;
}
