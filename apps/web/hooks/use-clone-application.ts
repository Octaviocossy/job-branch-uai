import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CloneApplicationInput } from "@/models";
import { invalidateBranchDependentQueries } from "@/query/branch-dependent-keys";
import { applications_service } from "@/services/applications.service";

export const useCloneApplication = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, destino }: { id: string; destino: CloneApplicationInput }) => applications_service.clone(id, destino),
    onSuccess: () => {
      invalidateBranchDependentQueries(queryClient);
    },
  });
};
