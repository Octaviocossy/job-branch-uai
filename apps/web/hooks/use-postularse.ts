import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateBranchDependentQueries } from "@/query/branch-dependent-keys";
import { VACANTES_QUERY_KEY } from "@/query/vacantes-query-key";
import { vacantes_service } from "@/services/vacantes.service";

export const usePostularse = (vacanteId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (cvVersionId: string) => vacantes_service.postularse(vacanteId, { cvVersionId }),
    onSuccess: () => {
      invalidateBranchDependentQueries(queryClient);
      queryClient.invalidateQueries({ queryKey: VACANTES_QUERY_KEY });
    },
  });
};
