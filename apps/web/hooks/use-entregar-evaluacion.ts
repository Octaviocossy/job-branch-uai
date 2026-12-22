import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateBranchDependentQueries } from "@/query/branch-dependent-keys";
import { evaluaciones_service } from "@/services/evaluaciones.service";

export const useEntregarEvaluacion = (id: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => evaluaciones_service.entregar(id),
    onSuccess: () => invalidateBranchDependentQueries(queryClient),
  });
};
