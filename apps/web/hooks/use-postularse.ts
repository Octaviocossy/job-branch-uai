import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateBranchDependentQueries } from "@/query/branch-dependent-keys";
import { vacantes_service } from "@/services/vacantes.service";

export const usePostularse = (vacanteId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (cvVersionId: string) => vacantes_service.postularse(vacanteId, { cvVersionId }),
    onSuccess: () => {
      invalidateBranchDependentQueries(queryClient);
    },
  });
};
