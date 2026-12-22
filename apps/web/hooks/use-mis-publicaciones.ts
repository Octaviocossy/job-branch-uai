import { useQuery } from "@tanstack/react-query";
import { VACANTES_QUERY_KEY } from "@/query/vacantes-query-key";
import { vacantes_service } from "@/services/vacantes.service";

export const useMisPublicaciones = () =>
  useQuery({
    queryKey: [...VACANTES_QUERY_KEY, "mias"],
    queryFn: ({ signal }) => vacantes_service.listMias(signal),
  });
