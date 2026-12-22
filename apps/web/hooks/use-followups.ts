import { useQuery } from "@tanstack/react-query";
import { followup_service } from "@/services/followup.service";

export const useFollowups = ({ enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: ["followup"],
    queryFn: ({ signal }) => followup_service.list(signal),
    enabled,
  });
