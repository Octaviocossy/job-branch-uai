import { useQuery } from "@tanstack/react-query";
import { EVALUACIONES_QUERY_KEY } from "@/query/evaluaciones-query-key";
import { evaluaciones_service } from "@/services/evaluaciones.service";

/** The caller's evaluations, or those of one of their branches. */
export const useEvaluaciones = (ramaId?: string) =>
  useQuery({
    queryKey: [...EVALUACIONES_QUERY_KEY, "lista", ramaId ?? "todas"],
    queryFn: ({ signal }) => evaluaciones_service.list(ramaId, signal),
  });
