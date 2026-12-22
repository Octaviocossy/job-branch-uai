import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { GuardarPlantillaInput } from "@/models";
import { PLANTILLAS_QUERY_KEY } from "@/query/plantillas-query-key";
import { plantillas_service } from "@/services/plantillas.service";

export interface GuardarPlantillaVariables {
  /** The template being edited; omitted to create one. */
  id?: string;
  input: GuardarPlantillaInput;
}

export const useGuardarPlantilla = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: GuardarPlantillaVariables) => (id ? plantillas_service.update(id, input) : plantillas_service.create(input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PLANTILLAS_QUERY_KEY });
    },
  });
};
