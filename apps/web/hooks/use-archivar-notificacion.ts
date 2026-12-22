import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateNotificaciones } from "@/query/notificaciones-query-key";
import { notificaciones_service } from "@/services/notificaciones.service";

export const useArchivarNotificacion = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificaciones_service.archivar(id),
    onSuccess: () => {
      invalidateNotificaciones(queryClient);
    },
  });
};
