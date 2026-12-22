import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ActualizarMisDatosInput } from "@/models";
import { MIS_DATOS_QUERY_KEY } from "@/query/mis-datos-query-key";
import { personas_service } from "@/services/personas.service";

export const useActualizarMisDatos = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: ActualizarMisDatosInput) => personas_service.updateMe(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MIS_DATOS_QUERY_KEY });
    },
  });
};
