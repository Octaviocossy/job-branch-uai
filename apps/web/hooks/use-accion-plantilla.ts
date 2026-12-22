import { useMutation, useQueryClient } from "@tanstack/react-query";
import { EResult, type PlantillaTest, type TResult } from "@/models";
import { PLANTILLAS_QUERY_KEY } from "@/query/plantillas-query-key";
import { plantillas_service } from "@/services/plantillas.service";

export interface AccionPlantilla {
  accion: "publicar" | "derivar" | "archivar" | "descartar";
  id: string;
}

/** The template the action answers with; a discarded one answers with nothing. */
function ejecutar({ accion, id }: AccionPlantilla): Promise<TResult<PlantillaTest | undefined>> {
  switch (accion) {
    case "publicar":
      return plantillas_service.publicar(id);
    case "derivar":
      return plantillas_service.derivar(id);
    case "archivar":
      return plantillas_service.archivar(id);
    case "descartar":
      return plantillas_service.descartar(id);
  }
}

export const useAccionPlantilla = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ejecutar,
    onSuccess: (result, { accion }) => {
      // A discarded template is gone: asking for it again would only show "no existe" on the way out.
      const descartada = accion === "descartar" && result.type === EResult.SUCCESS;

      queryClient.invalidateQueries({ queryKey: descartada ? [...PLANTILLAS_QUERY_KEY, "banco"] : PLANTILLAS_QUERY_KEY });
    },
  });
};
