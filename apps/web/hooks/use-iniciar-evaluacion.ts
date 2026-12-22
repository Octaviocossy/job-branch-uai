import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateBranchDependentQueries } from "@/query/branch-dependent-keys";
import { evaluaciones_service } from "@/services/evaluaciones.service";

export const useIniciarEvaluacion = (id: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => evaluaciones_service.iniciar(id),
    onSuccess: () => invalidateBranchDependentQueries(queryClient),
  });
};
