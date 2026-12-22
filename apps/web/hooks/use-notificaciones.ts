import { useInfiniteQuery } from "@tanstack/react-query";
import { EResult, type NotificacionTipo, type NotificacionVista } from "@/models";
import { NOTIFICACIONES_LISTA_QUERY_KEY } from "@/query/notificaciones-query-key";
import { notificaciones_service } from "@/services/notificaciones.service";

export interface FiltrosNotificaciones {
  vista: NotificacionVista;
  tipo?: NotificacionTipo;
}

export const useNotificaciones = (filtros: FiltrosNotificaciones) =>
  useInfiniteQuery({
    queryKey: [...NOTIFICACIONES_LISTA_QUERY_KEY, filtros],
    queryFn: ({ pageParam, signal }) => notificaciones_service.list({ ...filtros, antesDe: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (ultima) => (ultima.type === EResult.SUCCESS ? (ultima.value.siguiente ?? undefined) : undefined),
  });
