import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CalificarRespuestaInput } from "@/models";
import { EVALUACIONES_QUERY_KEY } from "@/query/evaluaciones-query-key";
import { evaluaciones_service } from "@/services/evaluaciones.service";

export const useCalificarRespuesta = (id: string, respuestaId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CalificarRespuestaInput) => evaluaciones_service.calificar(id, respuestaId, input),
    // Returned, so the save is pending until the screen shows what was stored. A refusal can also mean it moved on.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...EVALUACIONES_QUERY_KEY] }),
  });
};
