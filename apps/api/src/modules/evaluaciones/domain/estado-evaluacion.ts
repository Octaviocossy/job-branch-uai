import type { EvaluacionEstado } from "@repo/models";
import { TransicionEvaluacionInvalidaError } from "./errors/evaluaciones.errors";

// One class per state of an EvaluacionTecnica (State pattern, SPEC 14.4 and 19.20). They share this file because a state
// names the one that follows it, and separate files would import each other in a circle.

/** Every transition is refused unless a state takes it, except archiving: its branch can close at any time. */
export abstract class EstadoEvaluacion {
  abstract readonly nombre: EvaluacionEstado;
  /** Unfinished: its branch cancels it when it closes (invariant 32). */
  abstract readonly inconclusa: boolean;

  iniciar(): EstadoEvaluacion {
    return this.rechazar("iniciar");
  }

  responder(): EstadoEvaluacion {
    return this.rechazar("responder");
  }

  entregar(): EstadoEvaluacion {
    return this.rechazar("entregar");
  }

  corregirAutomaticamente(): EstadoEvaluacion {
    return this.rechazar("corregir");
  }

  enviarARevision(): EstadoEvaluacion {
    return this.rechazar("enviar a revisión");
  }

  calificar(): EstadoEvaluacion {
    return this.rechazar("calificar");
  }

  emitirVeredicto(): EstadoEvaluacion {
    return this.rechazar("emitir el veredicto de");
  }

  vencer(): EstadoEvaluacion {
    return this.rechazar("vencer");
  }

  archivar(): EstadoEvaluacion {
    return new Archivada();
  }

  protected rechazar(accion: string): never {
    throw new TransicionEvaluacionInvalidaError(this.nombre, accion);
  }
}

export class Asignada extends EstadoEvaluacion {
  readonly nombre = "Asignada";
  readonly inconclusa = true;

  override iniciar(): EstadoEvaluacion {
    return new EnCurso();
  }

  override vencer(): EstadoEvaluacion {
    return new Vencida();
  }
}

export class EnCurso extends EstadoEvaluacion {
  readonly nombre = "EnCurso";
  readonly inconclusa = true;

  override responder(): EstadoEvaluacion {
    return this;
  }

  override entregar(): EstadoEvaluacion {
    return new Entregada();
  }
}

export class Entregada extends EstadoEvaluacion {
  readonly nombre = "Entregada";
  readonly inconclusa = true;

  override corregirAutomaticamente(): EstadoEvaluacion {
    return new CorreccionAutomatica();
  }
}

export class CorreccionAutomatica extends EstadoEvaluacion {
  readonly nombre = "CorreccionAutomatica";
  readonly inconclusa = true;

  override enviarARevision(): EstadoEvaluacion {
    return new PendienteRevision();
  }

  /** With no code item left to review. */
  override emitirVeredicto(): EstadoEvaluacion {
    return new Corregida();
  }
}

export class PendienteRevision extends EstadoEvaluacion {
  readonly nombre = "PendienteRevision";
  readonly inconclusa = true;

  override calificar(): EstadoEvaluacion {
    return this;
  }

  override emitirVeredicto(): EstadoEvaluacion {
    return new Corregida();
  }
}

export class Corregida extends EstadoEvaluacion {
  readonly nombre = "Corregida";
  readonly inconclusa = false;
}

export class Vencida extends EstadoEvaluacion {
  readonly nombre = "Vencida";
  readonly inconclusa = false;
}

export class Archivada extends EstadoEvaluacion {
  readonly nombre = "Archivada";
  readonly inconclusa = false;

  override archivar(): EstadoEvaluacion {
    return this.rechazar("archivar");
  }
}

const ESTADOS: Record<EvaluacionEstado, () => EstadoEvaluacion> = {
  Asignada: () => new Asignada(),
  EnCurso: () => new EnCurso(),
  Entregada: () => new Entregada(),
  CorreccionAutomatica: () => new CorreccionAutomatica(),
  PendienteRevision: () => new PendienteRevision(),
  Corregida: () => new Corregida(),
  Vencida: () => new Vencida(),
  Archivada: () => new Archivada(),
};

/** The state a stored name stands for. */
export function estadoDe(nombre: EvaluacionEstado): EstadoEvaluacion {
  return ESTADOS[nombre]();
}
