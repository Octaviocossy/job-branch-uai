import type {
  AsignarEvaluacionInput,
  CalificarRespuestaInput,
  Correccion,
  Evaluacion,
  Intento,
  PlantillaResumen,
  RegistrarRespuestaInput,
  RespuestaGuardada,
  ResultadoEvaluacion,
  TResult,
} from "@/models";
import { api } from "@/utilities/api.utility";

export const evaluaciones_service = {
  /** Every evaluation of the caller's branches, or those of one of them. */
  list: (ramaId: string | undefined, signal?: AbortSignal): Promise<TResult<Evaluacion[]>> => api.get<Evaluacion[]>("/evaluaciones", ramaId ? { ramaId } : undefined, signal),

  view: (id: string, signal?: AbortSignal): Promise<TResult<Evaluacion>> => api.get<Evaluacion>(`/evaluaciones/${id}`, undefined, signal),

  plantillas: (ramaId: string, signal?: AbortSignal): Promise<TResult<PlantillaResumen[]>> => api.get<PlantillaResumen[]>("/evaluaciones/plantillas", { ramaId }, signal),

  resultado: (id: string, signal?: AbortSignal): Promise<TResult<ResultadoEvaluacion>> => api.get<ResultadoEvaluacion>(`/evaluaciones/${id}/resultado`, undefined, signal),

  asignar: (input: AsignarEvaluacionInput): Promise<TResult<Evaluacion>> => api.post<AsignarEvaluacionInput, Evaluacion>("/evaluaciones", input),

  iniciar: (id: string): Promise<TResult<Evaluacion>> => api.post<object, Evaluacion>(`/evaluaciones/${id}/iniciar`, {}),

  intento: (id: string, signal?: AbortSignal): Promise<TResult<Intento>> => api.get<Intento>(`/evaluaciones/${id}/intento`, undefined, signal),

  responder: (id: string, preguntaId: string, input: RegistrarRespuestaInput): Promise<TResult<RespuestaGuardada>> =>
    api.put<RegistrarRespuestaInput, RespuestaGuardada>(`/evaluaciones/${id}/respuestas/${preguntaId}`, input),

  entregar: (id: string): Promise<TResult<Evaluacion>> => api.post<object, Evaluacion>(`/evaluaciones/${id}/entregar`, {}),

  correccion: (id: string, signal?: AbortSignal): Promise<TResult<Correccion>> => api.get<Correccion>(`/evaluaciones/${id}/correccion`, undefined, signal),

  calificar: (id: string, respuestaId: string, input: CalificarRespuestaInput): Promise<TResult<Correccion>> =>
    api.put<CalificarRespuestaInput, Correccion>(`/evaluaciones/${id}/correcciones/${respuestaId}`, input),

  emitirVeredicto: (id: string): Promise<TResult<Evaluacion>> => api.post<object, Evaluacion>(`/evaluaciones/${id}/veredicto`, {}),
};
