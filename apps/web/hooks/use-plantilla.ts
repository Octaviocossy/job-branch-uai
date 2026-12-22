import { useQuery } from "@tanstack/react-query";
import { PLANTILLAS_QUERY_KEY } from "@/query/plantillas-query-key";
import { plantillas_service } from "@/services/plantillas.service";

export const usePlantilla = (id: string) =>
  useQuery({
    queryKey: [...PLANTILLAS_QUERY_KEY, "detalle", id],
    queryFn: ({ signal }) => plantillas_service.view(id, signal),
  });
