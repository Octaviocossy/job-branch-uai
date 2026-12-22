import type { QueryClient } from "@tanstack/react-query";

const NOTIFICACIONES_QUERY_KEY = ["notificaciones"] as const;
export const NOTIFICACIONES_LISTA_QUERY_KEY = [...NOTIFICACIONES_QUERY_KEY, "lista"] as const;
export const NO_LEIDAS_QUERY_KEY = [...NOTIFICACIONES_QUERY_KEY, "no-leidas"] as const;

/** The lists and the unread count: every action on a notification may change both. */
export const invalidateNotificaciones = (queryClient: QueryClient): Promise<void> => queryClient.invalidateQueries({ queryKey: NOTIFICACIONES_QUERY_KEY });
