import { useQuery } from "@tanstack/react-query";
import type { CriteriosBusqueda } from "@/models";
import { suscripciones_service } from "@/services/suscripciones.service";

/** How many vacancies published today an alert with these criteria matches. */
export const useCoincidencias = (criterios: CriteriosBusqueda) =>
  useQuery({
    queryKey: ["coincidencias", criterios],
    queryFn: ({ signal }) => suscripciones_service.coincidencias(criterios, signal),
    enabled: criterios.tecnologias.length > 0,
  });
