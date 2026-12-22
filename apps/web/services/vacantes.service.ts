import type {
  AgregarCandidatoInput,
  Application,
  Cantidad,
  CerrarVacanteInput,
  CriteriosBusqueda,
  GuardarVacanteInput,
  MisPublicaciones,
  PostularseInput,
  RenovarVacanteInput,
  TResult,
  Vacante,
  VacanteDetalle,
  VacantesPublicadas,
} from "@/models";
import { api } from "@/utilities/api.utility";
import { criteriosToParams } from "@/utilities/criterios.utility";

export const vacantes_service = {
  list: (criterios: CriteriosBusqueda, signal?: AbortSignal): Promise<TResult<VacantesPublicadas>> =>
    api.get<VacantesPublicadas>("/vacantes", criteriosToParams(criterios), signal),

  listMias: (signal?: AbortSignal): Promise<TResult<MisPublicaciones>> => api.get<MisPublicaciones>("/vacantes/mias", undefined, signal),

  alcance: (criterios: CriteriosBusqueda, signal?: AbortSignal): Promise<TResult<Cantidad>> => api.get<Cantidad>("/vacantes/alcance", criteriosToParams(criterios), signal),

  view: (id: string, signal?: AbortSignal): Promise<TResult<VacanteDetalle>> => api.get<VacanteDetalle>(`/vacantes/${id}`, undefined, signal),

  create: (input: GuardarVacanteInput): Promise<TResult<Vacante>> => api.post<GuardarVacanteInput, Vacante>("/vacantes", input),

  update: (id: string, input: GuardarVacanteInput): Promise<TResult<Vacante>> => api.patch<GuardarVacanteInput, Vacante>(`/vacantes/${id}`, input),

  pausar: (id: string): Promise<TResult<Vacante>> => api.post<undefined, Vacante>(`/vacantes/${id}/pausar`, undefined),

  reanudar: (id: string): Promise<TResult<Vacante>> => api.post<undefined, Vacante>(`/vacantes/${id}/reanudar`, undefined),

  renovar: (id: string, input: RenovarVacanteInput): Promise<TResult<Vacante>> => api.post<RenovarVacanteInput, Vacante>(`/vacantes/${id}/renovar`, input),

  cerrar: (id: string, input: CerrarVacanteInput): Promise<TResult<Vacante>> => api.post<CerrarVacanteInput, Vacante>(`/vacantes/${id}/cerrar`, input),

  descartar: (id: string): Promise<TResult<void>> => api.delete<void>(`/vacantes/${id}`),

  postularse: (id: string, input: PostularseInput): Promise<TResult<Application>> => api.post<PostularseInput, Application>(`/vacantes/${id}/postulaciones`, input),

  agregarCandidato: (id: string, input: AgregarCandidatoInput): Promise<TResult<Application>> => api.post<AgregarCandidatoInput, Application>(`/vacantes/${id}/candidatos`, input),
};
