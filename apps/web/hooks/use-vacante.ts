import { useQuery } from "@tanstack/react-query";
import { VACANTES_QUERY_KEY } from "@/query/vacantes-query-key";
import { vacantes_service } from "@/services/vacantes.service";

export const useVacante = (id: string) =>
  useQuery({
    queryKey: [...VACANTES_QUERY_KEY, "detalle", id],
    queryFn: ({ signal }) => vacantes_service.view(id, signal),
  });
