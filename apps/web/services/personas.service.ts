import type { ActualizarMisDatosInput, MisDatos, TResult } from "@/models";
import { api } from "@/utilities/api.utility";

export const personas_service = {
  me: (signal?: AbortSignal): Promise<TResult<MisDatos>> => api.get<MisDatos>("/personas/me", undefined, signal),

  updateMe: (input: ActualizarMisDatosInput): Promise<TResult<MisDatos>> => api.patch<ActualizarMisDatosInput, MisDatos>("/personas/me", input),
};
