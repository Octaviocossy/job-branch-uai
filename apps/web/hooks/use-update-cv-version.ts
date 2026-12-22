import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { UpdateCvVersionInput } from "@/models";
import { cv_versions_service } from "@/services/cv-versions.service";

export const useUpdateCvVersion = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateCvVersionInput }) => cv_versions_service.update(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cv-versions"] });
    },
  });
};
