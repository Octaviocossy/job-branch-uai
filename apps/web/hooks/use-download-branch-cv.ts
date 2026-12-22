import { useMutation } from "@tanstack/react-query";
import { applications_service } from "@/services/applications.service";

/** A mutation and not a query, and dropped with its screen: a CV is fetched when asked for and cached nowhere. */
export const useDownloadBranchCv = () => useMutation({ mutationFn: (id: string) => applications_service.getCv(id), gcTime: 0 });
