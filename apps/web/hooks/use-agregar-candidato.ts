import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateBranchDependentQueries } from "@/query/branch-dependent-keys";
import { vacantes_service } from "@/services/vacantes.service";

export const useAgregarCandidato = (vacanteId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (postulanteId: string) => vacantes_service.agregarCandidato(vacanteId, { postulanteId }),
    onSuccess: () => {
      invalidateBranchDependentQueries(queryClient);
    },
  });
};
