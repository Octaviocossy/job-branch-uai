import { Inject, Injectable } from "@nestjs/common";
import { AppLogger } from "../../../../shared/logger/app.logger";
import type { Suscripcion } from "../../../publicaciones/domain/suscripcion";
import { SUSCRIPCION_REPOSITORY, type SuscripcionRepository } from "../../../publicaciones/domain/suscripcion.repository";
import { VACANTE_REPOSITORY, type VacanteRepository } from "../../../publicaciones/domain/vacante.repository";
import { EmitirNotificacionUseCase } from "./emitir-notificacion.use-case";

/** Notifies every Postulante with a matching alert, once each. Running it again after a failure only fills the gaps. */
@Injectable()
export class NotificarNuevaVacanteUseCase {
  constructor(
    @Inject(VACANTE_REPOSITORY) private readonly vacantes: VacanteRepository,
    @Inject(SUSCRIPCION_REPOSITORY) private readonly suscripciones: SuscripcionRepository,
    private readonly emitir: EmitirNotificacionUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(NotificarNuevaVacanteUseCase.name);
  }

  async execute(vacanteId: string): Promise<void> {
    const vacante = (await this.vacantes.buscarPorId(vacanteId))?.vacante;

    if (vacante?.estado !== "Publicada") {
      return;
    }

    const { titulo, empresa, modalidad, seniority, tecnologias } = vacante.datos;
    const porUsuario = new Map<string, Suscripcion[]>();

    for (const suscripcion of await this.suscripciones.buscarCoincidentes(vacante)) {
      const { usuarioId } = suscripcion.datos;
      porUsuario.set(usuarioId, [...(porUsuario.get(usuarioId) ?? []), suscripcion]);
    }

    for (const [usuarioId, coincidentes] of porUsuario) {
      const resultado = await this.emitir.execute({
        usuarioId,
        tipo: "NUEVA_VACANTE",
        titulo: `Nueva vacante: ${titulo}`,
        mensaje: `${empresa} · ${seniority} · ${modalidad} · ${tecnologias.join(", ")}`,
        tipoOrigen: "Vacante",
        idOrigen: vacanteId,
        claveEvento: vacanteId,
      });

      // Two alerts matching the same vacancy make one notification, and both count it.
      if (resultado !== "omitida") {
        await this.suscripciones.registrarCoincidencias(
          vacanteId,
          coincidentes.map((suscripcion) => suscripcion.id),
        );
      }
    }

    await this.vacantes.marcarNotificada(vacanteId);
    this.logger.log(`Notified vacante id=${vacanteId} to ${porUsuario.size} postulante(s)`);
  }
}
