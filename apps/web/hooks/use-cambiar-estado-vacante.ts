import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { TResult, Vacante } from "@/models";
import { VACANTES_QUERY_KEY } from "@/query/vacantes-query-key";
import { vacantes_service } from "@/services/vacantes.service";

export type CambioEstadoVacante =
  | { accion: "pausar"; id: string }
  | { accion: "reanudar"; id: string }
  | { accion: "renovar"; id: string; fechaVencimiento: string }
  | { accion: "cerrar"; id: string; confirmar: boolean };

function cambiarEstado(cambio: CambioEstadoVacante): Promise<TResult<Vacante>> {
  switch (cambio.accion) {
    case "pausar":
      return vacantes_service.pausar(cambio.id);
    case "reanudar":
      return vacantes_service.reanudar(cambio.id);
    case "renovar":
      return vacantes_service.renovar(cambio.id, { fechaVencimiento: cambio.fechaVencimiento });
    case "cerrar":
      return vacantes_service.cerrar(cambio.id, { confirmar: cambio.confirmar });
  }
}

export const useCambiarEstadoVacante = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: cambiarEstado,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: VACANTES_QUERY_KEY });
    },
  });
};
