import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ADMIN_BRANCHES_QUERY_KEY } from "@/query/admin-branches-query-key";
import { invalidateBranchDependentQueries } from "@/query/branch-dependent-keys";
import { admin_branches_service } from "@/services/admin-branches.service";

export const useReactivateBranch = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => admin_branches_service.reactivate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ADMIN_BRANCHES_QUERY_KEY });
      invalidateBranchDependentQueries(queryClient);
    },
  });
};
