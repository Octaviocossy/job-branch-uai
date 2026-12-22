import type { Application, ArchiveApplicationInput, CloneApplicationInput, CreateApplicationInput, CreateHitoInput, TResult } from "@/models";
import { api } from "@/utilities/api.utility";

export const applications_service = {
  list: (signal?: AbortSignal): Promise<TResult<Application[]>> => api.get<Application[]>("/branches", undefined, signal),

  getById: (id: string, signal?: AbortSignal): Promise<TResult<Application>> => api.get<Application>(`/branches/${id}`, undefined, signal),

  /** The CV sent on the branch, for its responsible Recruiter. */
  getCv: (id: string): Promise<TResult<Blob>> => api.getBlob(`/branches/${id}/cv`),

  create: (input: CreateApplicationInput): Promise<TResult<Application>> => api.post<CreateApplicationInput, Application>("/branches", input),

  clone: (id: string, input: CloneApplicationInput): Promise<TResult<Application>> => api.post<CloneApplicationInput, Application>(`/branches/${id}/clone`, input),

  archive: (id: string, input: ArchiveApplicationInput): Promise<TResult<Application>> => api.post<ArchiveApplicationInput, Application>(`/branches/${id}/archive`, input),

  addHito: (id: string, input: CreateHitoInput): Promise<TResult<Application>> => api.post<CreateHitoInput, Application>(`/branches/${id}/hitos`, input),
};
