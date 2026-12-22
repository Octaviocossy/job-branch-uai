import { Inject, Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { PERSONA_CREATED_EVENT, type PersonaCreatedEvent } from "../../../persona/domain/events/persona-created.event";
import { PREFERENCIA_REPOSITORY, type PreferenciaRepository } from "../../domain/preferencia.repository";
import { preferenciasPorDefecto } from "../../domain/preferencias";

@Injectable()
export class PersonaCreatedListener {
  constructor(
    @Inject(PREFERENCIA_REPOSITORY) private readonly preferencias: PreferenciaRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(PersonaCreatedListener.name);
  }

  @OnEvent(PERSONA_CREATED_EVENT)
  async handle({ usuarioId, tipo }: PersonaCreatedEvent): Promise<void> {
    try {
      await this.preferencias.guardar(usuarioId, preferenciasPorDefecto(tipo));
    } catch (error) {
      // Not fatal: a tipo without a stored preference reads as its default.
      this.logger.error(`Failed to store the default preferences usuario=${usuarioId}`, error);
    }
  }
}
