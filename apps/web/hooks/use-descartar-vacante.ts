import { useMutation, useQueryClient } from "@tanstack/react-query";
import { VACANTES_QUERY_KEY } from "@/query/vacantes-query-key";
import { vacantes_service } from "@/services/vacantes.service";

export const useDescartarVacante = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => vacantes_service.descartar(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: VACANTES_QUERY_KEY });
    },
  });
};
