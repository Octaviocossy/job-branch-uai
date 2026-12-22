import { useQuery } from "@tanstack/react-query";
import { EVALUACIONES_QUERY_KEY } from "@/query/evaluaciones-query-key";
import { evaluaciones_service } from "@/services/evaluaciones.service";

export const useResultadoEvaluacion = (id: string) =>
  useQuery({
    queryKey: [...EVALUACIONES_QUERY_KEY, "resultado", id],
    queryFn: ({ signal }) => evaluaciones_service.resultado(id, signal),
  });
