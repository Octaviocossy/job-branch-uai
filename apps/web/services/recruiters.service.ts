import type { Recruiters, TResult } from "@/models";
import { api } from "@/utilities/api.utility";

export const recruiters_service = {
  list: (signal?: AbortSignal): Promise<TResult<Recruiters>> => api.get<Recruiters>("/recruiters", undefined, signal),
};
