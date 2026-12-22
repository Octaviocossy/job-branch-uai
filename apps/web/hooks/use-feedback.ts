import { useQuery } from "@tanstack/react-query";
import { applications_service } from "@/services/applications.service";

export const useFeedback = (branchId: string, hitoId: string, enabled: boolean) =>
  useQuery({
    queryKey: ["applications", branchId, "feedback", hitoId],
    queryFn: ({ signal }) => applications_service.getFeedback(branchId, hitoId, signal),
    enabled,
  });
