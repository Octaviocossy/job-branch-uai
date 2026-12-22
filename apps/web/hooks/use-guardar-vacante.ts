import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { GuardarVacanteInput } from "@/models";
import { VACANTES_QUERY_KEY } from "@/query/vacantes-query-key";
import { vacantes_service } from "@/services/vacantes.service";

export interface GuardarVacanteVariables {
  /** The draft being edited; omitted to create one. */
  id?: string;
  input: GuardarVacanteInput;
}

export const useGuardarVacante = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: GuardarVacanteVariables) => (id ? vacantes_service.update(id, input) : vacantes_service.create(input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: VACANTES_QUERY_KEY });
    },
  });
};
