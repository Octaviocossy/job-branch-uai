import type { AsignarEvaluacionInput, Evaluacion, PlantillaResumen, TResult } from "@/models";
import { api } from "@/utilities/api.utility";

export const evaluaciones_service = {
  /** Every evaluation of the caller's branches, or those of one of them. */
  list: (ramaId: string | undefined, signal?: AbortSignal): Promise<TResult<Evaluacion[]>> => api.get<Evaluacion[]>("/evaluaciones", ramaId ? { ramaId } : undefined, signal),

  view: (id: string, signal?: AbortSignal): Promise<TResult<Evaluacion>> => api.get<Evaluacion>(`/evaluaciones/${id}`, undefined, signal),

  plantillas: (ramaId: string, signal?: AbortSignal): Promise<TResult<PlantillaResumen[]>> => api.get<PlantillaResumen[]>("/evaluaciones/plantillas", { ramaId }, signal),

  asignar: (input: AsignarEvaluacionInput): Promise<TResult<Evaluacion>> => api.post<AsignarEvaluacionInput, Evaluacion>("/evaluaciones", input),
};
