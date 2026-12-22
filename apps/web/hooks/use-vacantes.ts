import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { CriteriosBusqueda } from "@/models";
import { VACANTES_QUERY_KEY } from "@/query/vacantes-query-key";
import { vacantes_service } from "@/services/vacantes.service";

/** The published, unexpired vacancies matching the criteria; no technology means any. */
export const useVacantes = (criterios: CriteriosBusqueda) =>
  useQuery({
    queryKey: [...VACANTES_QUERY_KEY, "publicadas", criterios],
    queryFn: ({ signal }) => vacantes_service.list(criterios, signal),
    // The list stays on screen while a filter changes.
    placeholderData: keepPreviousData,
  });
