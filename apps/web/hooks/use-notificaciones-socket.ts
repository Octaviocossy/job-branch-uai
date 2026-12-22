import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { io } from "socket.io-client";
import { EResult, type NoLeidas, type TResult } from "@/models";
import { invalidateNotificaciones, NO_LEIDAS_QUERY_KEY, NOTIFICACIONES_LISTA_QUERY_KEY } from "@/query/notificaciones-query-key";
import { getAuthToken } from "@/utilities/auth-token.utility";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const EVENTO_CAMBIO = "notificaciones:cambio";

/** Mounted once, in the sidebar. The server pushes only the unread count; the lists are fetched again over HTTP. */
export const useNotificacionesSocket = (enabled: boolean): void => {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;

    const socket = io(API_URL, { auth: (entregar) => entregar({ token: getAuthToken() }) });

    // Whatever was emitted while the socket was down did not reach it.
    socket.on("connect", () => {
      invalidateNotificaciones(queryClient);
    });

    socket.on(EVENTO_CAMBIO, (value: NoLeidas) => {
      queryClient.setQueryData<TResult<NoLeidas>>(NO_LEIDAS_QUERY_KEY, { type: EResult.SUCCESS, value, status: 200 });
      queryClient.invalidateQueries({ queryKey: NOTIFICACIONES_LISTA_QUERY_KEY });
    });

    return () => {
      socket.close();
    };
  }, [enabled, queryClient]);
};
