import { useMutation } from "@tanstack/react-query";
import { cv_versions_service } from "@/services/cv-versions.service";

/** A mutation and not a query, and dropped with its screen: a CV is fetched when asked for and cached nowhere. */
export const useDownloadCvFile = () => useMutation({ mutationFn: (id: string) => cv_versions_service.getFile(id), gcTime: 0 });
