import type { Cantidad, CriteriosBusqueda, GuardarSuscripcionInput, Suscripcion, SuscripcionListado, TResult } from "@/models";
import { api } from "@/utilities/api.utility";
import { criteriosToParams } from "@/utilities/criterios.utility";

export const suscripciones_service = {
  list: (signal?: AbortSignal): Promise<TResult<SuscripcionListado>> => api.get<SuscripcionListado>("/suscripciones", undefined, signal),

  coincidencias: (criterios: CriteriosBusqueda, signal?: AbortSignal): Promise<TResult<Cantidad>> =>
    api.get<Cantidad>("/suscripciones/coincidencias", criteriosToParams(criterios), signal),

  create: (input: GuardarSuscripcionInput): Promise<TResult<Suscripcion>> => api.post<GuardarSuscripcionInput, Suscripcion>("/suscripciones", input),

  update: (id: string, input: GuardarSuscripcionInput): Promise<TResult<Suscripcion>> => api.patch<GuardarSuscripcionInput, Suscripcion>(`/suscripciones/${id}`, input),

  pausar: (id: string): Promise<TResult<Suscripcion>> => api.post<undefined, Suscripcion>(`/suscripciones/${id}/pausar`, undefined),

  activar: (id: string): Promise<TResult<Suscripcion>> => api.post<undefined, Suscripcion>(`/suscripciones/${id}/activar`, undefined),

  delete: (id: string): Promise<TResult<void>> => api.delete<void>(`/suscripciones/${id}`),
};
