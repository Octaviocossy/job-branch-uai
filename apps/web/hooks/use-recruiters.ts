import { useQuery } from "@tanstack/react-query";
import { recruiters_service } from "@/services/recruiters.service";

export const useRecruiters = () =>
  useQuery({
    queryKey: ["recruiters"],
    queryFn: ({ signal }) => recruiters_service.list(signal),
  });
