import type {
  AperturaNotificacion,
  GuardarPreferenciasInput,
  ListarNotificacionesQuery,
  NoLeidas,
  Notificacion,
  NotificacionListado,
  PreferenciaNotificacion,
  TResult,
} from "@/models";
import { api } from "@/utilities/api.utility";

export const notificaciones_service = {
  list: (query: Partial<ListarNotificacionesQuery>, signal?: AbortSignal): Promise<TResult<NotificacionListado>> => api.get<NotificacionListado>("/notificaciones", query, signal),

  noLeidas: (signal?: AbortSignal): Promise<TResult<NoLeidas>> => api.get<NoLeidas>("/notificaciones/no-leidas", undefined, signal),

  leerTodas: (): Promise<TResult<NoLeidas>> => api.post<undefined, NoLeidas>("/notificaciones/leer-todas", undefined),

  abrir: (id: string): Promise<TResult<AperturaNotificacion>> => api.post<undefined, AperturaNotificacion>(`/notificaciones/${id}/abrir`, undefined),

  marcarNoLeida: (id: string): Promise<TResult<Notificacion>> => api.post<undefined, Notificacion>(`/notificaciones/${id}/no-leida`, undefined),

  archivar: (id: string): Promise<TResult<Notificacion>> => api.post<undefined, Notificacion>(`/notificaciones/${id}/archivar`, undefined),

  verPreferencias: (signal?: AbortSignal): Promise<TResult<PreferenciaNotificacion[]>> => api.get<PreferenciaNotificacion[]>("/preferencias-notificacion", undefined, signal),

  guardarPreferencias: (input: GuardarPreferenciasInput): Promise<TResult<PreferenciaNotificacion[]>> =>
    api.put<GuardarPreferenciasInput, PreferenciaNotificacion[]>("/preferencias-notificacion", input),

  restablecerPreferencias: (): Promise<TResult<PreferenciaNotificacion[]>> => api.post<undefined, PreferenciaNotificacion[]>("/preferencias-notificacion/restablecer", undefined),
};
