import { DomainRuleError } from "../../../../common/errors/domain-rule.error";

/** A domain rule of vacancies or alerts was broken. */
export abstract class PublicacionesError extends DomainRuleError {}

export class VacanteNoEncontradaError extends PublicacionesError {
  readonly codigo = "VACANTE_NO_ENCONTRADA";

  constructor() {
    super("La vacante no existe o no está disponible");
  }
}

export class TransicionVacanteInvalidaError extends PublicacionesError {
  readonly codigo = "TRANSICION_INVALIDA";

  constructor(estado: string, accion: string) {
    super(`No se puede ${accion} una vacante en estado ${estado}`);
  }
}

export class VacanteIncompletaError extends PublicacionesError {
  readonly codigo = "VACANTE_INCOMPLETA";
  override readonly detalle: { campos: string[] };

  constructor(campos: string[]) {
    super(`Faltan datos para publicar la vacante: ${campos.join(", ")}`);
    this.detalle = { campos };
  }
}

export class FechaVencimientoInvalidaError extends PublicacionesError {
  readonly codigo = "FECHA_VENCIMIENTO_INVALIDA";
  override readonly detalle = { campos: ["fechaVencimiento"] };

  constructor() {
    super("La fecha de vencimiento debe ser posterior a hoy");
  }
}

export class RamasActivasError extends PublicacionesError {
  readonly codigo = "RAMAS_ACTIVAS";
  override readonly detalle: { ramasActivas: number };

  constructor(ramasActivas: number) {
    super(`La vacante tiene ${ramasActivas} ramas activas que seguirán su curso`);
    this.detalle = { ramasActivas };
  }
}

export class SuscripcionNoEncontradaError extends PublicacionesError {
  readonly codigo = "SUSCRIPCION_NO_ENCONTRADA";

  constructor() {
    super("La alerta no existe");
  }
}

export class LimiteSuscripcionesError extends PublicacionesError {
  readonly codigo = "LIMITE_ALCANZADO";

  constructor(maximo: number) {
    super(`Alcanzaste el máximo de ${maximo} alertas activas`);
  }
}

export class SuscripcionDuplicadaError extends PublicacionesError {
  readonly codigo = "SUSCRIPCION_DUPLICADA";
  override readonly detalle: { suscripcionId: string };

  constructor(suscripcionId: string) {
    super("Ya tenés una alerta con los mismos criterios");
    this.detalle = { suscripcionId };
  }
}
