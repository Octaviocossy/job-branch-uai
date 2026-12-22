import { useQuery } from "@tanstack/react-query";
import { evaluaciones_service } from "@/services/evaluaciones.service";

/**
 * The attempt being taken. Its key stays outside the evaluations' one and it never goes stale: a background refetch
 * must not replace what is being typed. It is not cached either, so coming back reads it again.
 */
export const useIntento = (id: string) =>
  useQuery({
    queryKey: ["intento", id],
    queryFn: ({ signal }) => evaluaciones_service.intento(id, signal),
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
  });
