import type { EvaluacionEstado, ProblemaPlantilla } from "@repo/models";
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

export class PlantillaNoActivaError extends EvaluacionesError {
  readonly codigo = "PLANTILLA_NO_ACTIVA";

  constructor() {
    super("La plantilla ya no está activa");
  }
}

export class PlantillaEnUsoError extends EvaluacionesError {
  readonly codigo = "PLANTILLA_EN_USO";

  constructor() {
    super("La plantilla ya tiene evaluaciones asignadas: derivá una nueva versión");
  }
}

export class EvaluacionNoEncontradaError extends EvaluacionesError {
  readonly codigo = "EVALUACION_NO_ENCONTRADA";

  constructor() {
    super("La evaluación no existe");
  }
}

/** Also what a Recruiter who is not its responsible gets: to them it does not exist. */
export class RamaNoEncontradaError extends EvaluacionesError {
  readonly codigo = "RAMA_NO_ENCONTRADA";

  constructor() {
    super("La rama no existe");
  }
}

export class ProcesoCerradoError extends EvaluacionesError {
  readonly codigo = "PROCESO_CERRADO";

  constructor() {
    super("El proceso se encuentra cerrado");
  }
}

export class EvaluacionVigenteError extends EvaluacionesError {
  readonly codigo = "EVALUACION_VIGENTE";

  constructor() {
    super("Ya existe una evaluación en curso para esta plantilla");
  }
}

export class FechaLimiteInvalidaError extends EvaluacionesError {
  readonly codigo = "FECHA_LIMITE_INVALIDA";

  constructor() {
    super("La fecha límite tiene que ser posterior a este momento");
  }
}

export class TransicionEvaluacionInvalidaError extends EvaluacionesError {
  readonly codigo = "TRANSICION_INVALIDA";

  constructor(estado: string, accion: string) {
    super(`No se puede ${accion} una evaluación en estado ${estado}`);
  }
}

export class RespuestaInvalidaError extends EvaluacionesError {
  readonly codigo = "RESPUESTA_INVALIDA";

  constructor() {
    super("La respuesta no corresponde a esta pregunta");
  }
}

/** It is not an answered code item of this evaluation: nobody scores it by hand. */
export class RespuestaNoCorregibleError extends EvaluacionesError {
  readonly codigo = "RESPUESTA_NO_CORREGIBLE";

  constructor() {
    super("Ese ítem no se corrige a mano");
  }
}

export class PuntajeFueraDeRangoError extends EvaluacionesError {
  readonly codigo = "PUNTAJE_FUERA_DE_RANGO";

  constructor(maximo: number) {
    super(`El puntaje tiene que estar entre 0 y ${maximo}`);
  }
}

export class CorreccionIncompletaError extends EvaluacionesError {
  readonly codigo = "CORRECCION_INCOMPLETA";

  constructor(pendientes: number) {
    super(pendientes === 1 ? "Falta corregir 1 ítem de código" : `Falta corregir ${pendientes} ítems de código`);
  }
}

export class ResultadoNoDisponibleError extends EvaluacionesError {
  readonly codigo = "RESULTADO_NO_DISPONIBLE";

  constructor() {
    super("Todavía no hay un resultado para mostrar");
  }
}

/** The attempt could no longer be acted on: its time or its branch ran out first. `estado` is where that left it. */
export class IntentoCerradoError extends EvaluacionesError {
  readonly codigo = "INTENTO_CERRADO";

  constructor(estado: EvaluacionEstado) {
    super(motivoDeCierre(estado));
  }
}

function motivoDeCierre(estado: EvaluacionEstado): string {
  if (estado === "Vencida") {
    return "El plazo venció: ya no podés iniciar este test";
  }

  return estado === "Archivada" ? "El proceso se cerró y el test se canceló" : "El tiempo terminó: se entregó lo que habías respondido";
}
