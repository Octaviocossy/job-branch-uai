import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cv_versions_service } from "@/services/cv-versions.service";

export const useUnarchiveCvVersion = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => cv_versions_service.unarchive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cv-versions"] });
    },
  });
};
