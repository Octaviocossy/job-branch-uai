import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AsignarEvaluacionInput } from "@/models";
import { invalidateBranchDependentQueries } from "@/query/branch-dependent-keys";
import { PLANTILLAS_QUERY_KEY } from "@/query/plantillas-query-key";
import { evaluaciones_service } from "@/services/evaluaciones.service";

export const useAsignarEvaluacion = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: AsignarEvaluacionInput) => evaluaciones_service.asignar(input),
    onSuccess: () => {
      invalidateBranchDependentQueries(queryClient);
      // The assigned template can no longer be edited.
      queryClient.invalidateQueries({ queryKey: PLANTILLAS_QUERY_KEY });
    },
  });
};
