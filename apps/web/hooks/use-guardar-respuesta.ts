import { useMutation } from "@tanstack/react-query";
import { EResult } from "@/models";
import { evaluaciones_service } from "@/services/evaluaciones.service";

/** Saves the answer to one question. A failed save throws its `ApiError`. */
export const useGuardarRespuesta = (evaluacionId: string, preguntaId: string) =>
  useMutation({
    // The saves of one question run in order, so an old text never lands over a newer one.
    scope: { id: preguntaId },
    // Without it a save made offline waits in silence instead of failing where the Postulante can see it.
    networkMode: "always",
    mutationFn: async (contenido: string) => {
      const result = await evaluaciones_service.responder(evaluacionId, preguntaId, { contenido });

      if (result.type === EResult.ERROR) {
        throw result.value;
      }

      return result.value;
    },
  });
