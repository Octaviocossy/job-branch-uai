import type { PostulantesConPerfil, TResult } from "@/models";
import { api } from "@/utilities/api.utility";

export const postulantes_service = {
  list: (signal?: AbortSignal): Promise<TResult<PostulantesConPerfil>> => api.get<PostulantesConPerfil>("/postulantes", undefined, signal),
};
