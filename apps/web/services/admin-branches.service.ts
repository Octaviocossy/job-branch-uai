import type { BranchSummaries, BranchSummary, ReassignBranchInput, TResult } from "@/models";
import { api } from "@/utilities/api.utility";

/** The Administrador's view of every branch. */
export const admin_branches_service = {
  list: (signal?: AbortSignal): Promise<TResult<BranchSummaries>> => api.get<BranchSummaries>("/admin/branches", undefined, signal),

  reassign: (id: string, input: ReassignBranchInput): Promise<TResult<BranchSummary>> => api.post<ReassignBranchInput, BranchSummary>(`/admin/branches/${id}/reassign`, input),

  reactivate: (id: string): Promise<TResult<BranchSummary>> => api.post<Record<string, never>, BranchSummary>(`/admin/branches/${id}/reactivate`, {}),
};
