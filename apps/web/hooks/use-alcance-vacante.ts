import { useQuery } from "@tanstack/react-query";
import type { CriteriosBusqueda } from "@/models";
import { vacantes_service } from "@/services/vacantes.service";

/** How many Postulantes hold an active alert that a vacancy with these criteria would match. */
export const useAlcanceVacante = (criterios: CriteriosBusqueda) =>
  useQuery({
    queryKey: ["alcance-vacante", criterios],
    queryFn: ({ signal }) => vacantes_service.alcance(criterios, signal),
    enabled: criterios.tecnologias.length > 0,
  });
