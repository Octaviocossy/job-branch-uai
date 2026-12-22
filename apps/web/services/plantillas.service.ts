import type { GuardarPlantillaInput, PlantillaResumen, PlantillaTest, TResult } from "@/models";
import { api } from "@/utilities/api.utility";

export const plantillas_service = {
  list: (signal?: AbortSignal): Promise<TResult<PlantillaResumen[]>> => api.get<PlantillaResumen[]>("/plantillas", undefined, signal),

  view: (id: string, signal?: AbortSignal): Promise<TResult<PlantillaTest>> => api.get<PlantillaTest>(`/plantillas/${id}`, undefined, signal),

  create: (input: GuardarPlantillaInput): Promise<TResult<PlantillaTest>> => api.post<GuardarPlantillaInput, PlantillaTest>("/plantillas", input),

  update: (id: string, input: GuardarPlantillaInput): Promise<TResult<PlantillaTest>> => api.patch<GuardarPlantillaInput, PlantillaTest>(`/plantillas/${id}`, input),

  publicar: (id: string): Promise<TResult<PlantillaTest>> => api.post<undefined, PlantillaTest>(`/plantillas/${id}/publicar`, undefined),

  derivar: (id: string): Promise<TResult<PlantillaTest>> => api.post<undefined, PlantillaTest>(`/plantillas/${id}/derivar`, undefined),

  archivar: (id: string): Promise<TResult<PlantillaTest>> => api.post<undefined, PlantillaTest>(`/plantillas/${id}/archivar`, undefined),

  descartar: (id: string): Promise<TResult<undefined>> => api.delete<undefined>(`/plantillas/${id}`),
};
