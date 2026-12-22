import { useMutation, useQueryClient } from "@tanstack/react-query";
import { EResult, type GuardarPreferenciasInput } from "@/models";
import { PREFERENCIAS_QUERY_KEY } from "@/query/preferencias-query-key";
import { notificaciones_service } from "@/services/notificaciones.service";

export const useGuardarPreferencias = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: GuardarPreferenciasInput) => notificaciones_service.guardarPreferencias(input),
    onSuccess: (result) => {
      if (result.type === EResult.SUCCESS) {
        queryClient.setQueryData(PREFERENCIAS_QUERY_KEY, result);
      }
    },
  });
};
