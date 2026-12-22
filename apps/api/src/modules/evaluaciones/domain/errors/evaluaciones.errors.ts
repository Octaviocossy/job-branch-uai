/** A domain rule of technical evaluations was broken; `codigo` lets a client tell the cases apart. */
export abstract class EvaluacionesError extends Error {
  abstract readonly codigo: string;
  /** Extra data the client needs to offer a way out. */
  readonly detalle: Record<string, unknown> = {};

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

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

export interface ProblemaPlantilla {
  /** The field it belongs to: `tecnologias`, `preguntas`, `puntajeAprobacion` or `preguntas.{i}`. */
  campo: string;
  mensaje: string;
}

export class PlantillaIncompletaError extends EvaluacionesError {
  readonly codigo = "PLANTILLA_INCOMPLETA";
  override readonly detalle: { problemas: ProblemaPlantilla[] };

  constructor(problemas: ProblemaPlantilla[]) {
    super("La plantilla no cumple las condiciones para estar publicada");
    this.detalle = { problemas };
  }
}
