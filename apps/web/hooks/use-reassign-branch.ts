import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ReassignBranchInput } from "@/models";
import { ADMIN_BRANCHES_QUERY_KEY } from "@/query/admin-branches-query-key";
import { invalidateBranchDependentQueries } from "@/query/branch-dependent-keys";
import { admin_branches_service } from "@/services/admin-branches.service";

export const useReassignBranch = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ReassignBranchInput }) => admin_branches_service.reassign(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ADMIN_BRANCHES_QUERY_KEY });
      invalidateBranchDependentQueries(queryClient);
    },
  });
};
