import { useQuery } from "@tanstack/react-query";
import { ADMIN_BRANCHES_QUERY_KEY } from "@/query/admin-branches-query-key";
import { admin_branches_service } from "@/services/admin-branches.service";

export const useAllBranches = () =>
  useQuery({
    queryKey: ADMIN_BRANCHES_QUERY_KEY,
    queryFn: ({ signal }) => admin_branches_service.list(signal),
  });
