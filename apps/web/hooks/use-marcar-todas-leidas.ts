import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateNotificaciones } from "@/query/notificaciones-query-key";
import { notificaciones_service } from "@/services/notificaciones.service";

export const useMarcarTodasLeidas = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => notificaciones_service.leerTodas(),
    onSuccess: () => {
      invalidateNotificaciones(queryClient);
    },
  });
};
