import { useQuery } from "@tanstack/react-query";
import { PREFERENCIAS_QUERY_KEY } from "@/query/preferencias-query-key";
import { notificaciones_service } from "@/services/notificaciones.service";

export const usePreferencias = () =>
  useQuery({
    queryKey: PREFERENCIAS_QUERY_KEY,
    queryFn: ({ signal }) => notificaciones_service.verPreferencias(signal),
  });
