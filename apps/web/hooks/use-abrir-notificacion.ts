import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateNotificaciones } from "@/query/notificaciones-query-key";
import { notificaciones_service } from "@/services/notificaciones.service";

export const useAbrirNotificacion = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificaciones_service.abrir(id),
    onSuccess: () => {
      invalidateNotificaciones(queryClient);
    },
  });
};
