import type { ProblemaPlantilla } from "@repo/models";
import { DomainRuleError } from "../../../../common/errors/domain-rule.error";

/** A domain rule of technical evaluations was broken. */
export abstract class EvaluacionesError extends DomainRuleError {}

export class PlantillaNoEncontradaError extends EvaluacionesError {
  readonly codigo = "PLANTILLA_NO_ENCONTRADA";

  constructor() {
    super("La plantilla no existe");
  }
}

export class TransicionPlantillaInvalidaError extends EvaluacionesError {
  readonly codigo = "TRANSICION_INVALIDA";

  constructor(estado: string, accion: string) {
    super(`No se puede ${accion} una plantilla en estado ${estado}`);
  }
}

export class PlantillaIncompletaError extends EvaluacionesError {
  readonly codigo = "PLANTILLA_INCOMPLETA";
  override readonly detalle: { problemas: ProblemaPlantilla[] };

  constructor(problemas: ProblemaPlantilla[]) {
    super("La plantilla no cumple las condiciones para estar publicada");
    this.detalle = { problemas };
  }
}
