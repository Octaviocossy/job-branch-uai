import { useQuery } from "@tanstack/react-query";
import { PLANTILLAS_QUERY_KEY } from "@/query/plantillas-query-key";
import { plantillas_service } from "@/services/plantillas.service";

export const usePlantillas = () =>
  useQuery({
    queryKey: [...PLANTILLAS_QUERY_KEY, "banco"],
    queryFn: ({ signal }) => plantillas_service.list(signal),
  });
