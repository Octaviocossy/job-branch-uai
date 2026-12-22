import { useQuery } from "@tanstack/react-query";
import { EResult } from "@/models";
import { NO_LEIDAS_QUERY_KEY } from "@/query/notificaciones-query-key";
import { notificaciones_service } from "@/services/notificaciones.service";

const REFRESCO_MS = 60_000;

/** The unread count. The socket keeps it current; the refetch covers a socket that could not connect. */
export const useNoLeidas = (enabled = true): number => {
  const { data } = useQuery({
    queryKey: NO_LEIDAS_QUERY_KEY,
    queryFn: ({ signal }) => notificaciones_service.noLeidas(signal),
    refetchInterval: REFRESCO_MS,
    enabled,
  });

  return data?.type === EResult.SUCCESS ? data.value.noLeidas : 0;
};
