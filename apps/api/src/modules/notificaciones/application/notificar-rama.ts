import type { NotificacionTipo, TipoOrigen } from "@repo/models";
import type { DescripcionRama, OrigenNotificacionRepository } from "../domain/origen-notificacion.repository";
import type { EmitirNotificacionUseCase } from "./use-cases/emitir-notificacion.use-case";

interface AvisoRama {
  ramaId: string;
  tipo: NotificacionTipo;
  tipoOrigen: Extract<TipoOrigen, "Rama" | "Chat" | "Evaluacion">;
  /** What opening the notice leads to; the branch itself unless given. */
  idOrigen?: string;
  claveEvento: string;
  destinatarios: (string | null)[];
  redactar: (rama: DescripcionRama) => { titulo: string; mensaje: string };
}

/** Notifies the given parties of a branch, naming it by its position and company. */
export async function notificarRama(
  origenes: OrigenNotificacionRepository,
  emitir: EmitirNotificacionUseCase,
  { ramaId, destinatarios, redactar, idOrigen = ramaId, ...aviso }: AvisoRama,
): Promise<void> {
  const rama = await origenes.describirRama(ramaId);

  if (!rama) {
    return;
  }

  for (const usuarioId of destinatarios) {
    if (usuarioId) {
      await emitir.execute({ ...aviso, ...redactar(rama), usuarioId, idOrigen });
    }
  }
}
