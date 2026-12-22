import { useMutation, useQueryClient } from "@tanstack/react-query";
import { EResult } from "@/models";
import { PREFERENCIAS_QUERY_KEY } from "@/query/preferencias-query-key";
import { notificaciones_service } from "@/services/notificaciones.service";

export const useRestablecerPreferencias = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => notificaciones_service.restablecerPreferencias(),
    onSuccess: (result) => {
      if (result.type === EResult.SUCCESS) {
        queryClient.setQueryData(PREFERENCIAS_QUERY_KEY, result);
      }
    },
  });
};
