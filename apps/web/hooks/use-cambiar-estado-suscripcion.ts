import { useMutation, useQueryClient } from "@tanstack/react-query";
import { SUSCRIPCIONES_QUERY_KEY } from "@/query/suscripciones-query-key";
import { suscripciones_service } from "@/services/suscripciones.service";

export const useCambiarEstadoSuscripcion = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, activar }: { id: string; activar: boolean }) => (activar ? suscripciones_service.activar(id) : suscripciones_service.pausar(id)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SUSCRIPCIONES_QUERY_KEY });
    },
  });
};
