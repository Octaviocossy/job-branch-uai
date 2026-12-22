import { useQuery } from "@tanstack/react-query";
import { SUSCRIPCIONES_QUERY_KEY } from "@/query/suscripciones-query-key";
import { suscripciones_service } from "@/services/suscripciones.service";

export const useSuscripciones = () =>
  useQuery({
    queryKey: SUSCRIPCIONES_QUERY_KEY,
    queryFn: ({ signal }) => suscripciones_service.list(signal),
  });
