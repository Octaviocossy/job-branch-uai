import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { GuardarSuscripcionInput } from "@/models";
import { SUSCRIPCIONES_QUERY_KEY } from "@/query/suscripciones-query-key";
import { suscripciones_service } from "@/services/suscripciones.service";

export interface GuardarSuscripcionVariables {
  /** The alert being edited; omitted to create one. */
  id?: string;
  input: GuardarSuscripcionInput;
}

export const useGuardarSuscripcion = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: GuardarSuscripcionVariables) => (id ? suscripciones_service.update(id, input) : suscripciones_service.create(input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SUSCRIPCIONES_QUERY_KEY });
    },
  });
};
