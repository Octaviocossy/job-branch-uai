import { useMutation, useQueryClient } from "@tanstack/react-query";
import { SUSCRIPCIONES_QUERY_KEY } from "@/query/suscripciones-query-key";
import { suscripciones_service } from "@/services/suscripciones.service";

export const useEliminarSuscripcion = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => suscripciones_service.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SUSCRIPCIONES_QUERY_KEY });
    },
  });
};
