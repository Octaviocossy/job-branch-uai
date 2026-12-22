import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ArchiveApplicationInput } from "@/models";
import { invalidateBranchDependentQueries } from "@/query/branch-dependent-keys";
import { applications_service } from "@/services/applications.service";

export const useArchiveApplication = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ArchiveApplicationInput }) => applications_service.archive(id, input),
    onSuccess: () => {
      invalidateBranchDependentQueries(queryClient);
    },
  });
};
