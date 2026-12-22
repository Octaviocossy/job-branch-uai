import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CreateFeedbackInput } from "@/models";
import { invalidateBranchDependentQueries } from "@/query/branch-dependent-keys";
import { applications_service } from "@/services/applications.service";

export const useAddFeedback = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, hitoId, input }: { id: string; hitoId: string; input: CreateFeedbackInput }) => applications_service.addFeedback(id, hitoId, input),
    onSuccess: () => {
      invalidateBranchDependentQueries(queryClient);
    },
  });
};
