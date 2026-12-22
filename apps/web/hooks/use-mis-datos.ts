import { useQuery } from "@tanstack/react-query";
import { MIS_DATOS_QUERY_KEY } from "@/query/mis-datos-query-key";
import { personas_service } from "@/services/personas.service";

export const useMisDatos = () =>
  useQuery({
    queryKey: MIS_DATOS_QUERY_KEY,
    queryFn: ({ signal }) => personas_service.me(signal),
  });
