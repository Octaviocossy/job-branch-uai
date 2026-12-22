import { useQuery } from "@tanstack/react-query";
import { PLANTILLAS_QUERY_KEY } from "@/query/plantillas-query-key";
import { evaluaciones_service } from "@/services/evaluaciones.service";

/** The templates that can be assigned to a branch. A change to the bank refetches them. */
export const usePlantillasCompatibles = (ramaId: string) =>
  useQuery({
    queryKey: [...PLANTILLAS_QUERY_KEY, "compatibles", ramaId],
    queryFn: ({ signal }) => evaluaciones_service.plantillas(ramaId, signal),
  });
