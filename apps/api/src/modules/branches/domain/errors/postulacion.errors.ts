/** An action on a branch, or opening one, was refused; `codigo` lets a client tell the cases apart. */
export abstract class PostulacionError extends Error {
  abstract readonly codigo: string;
  readonly detalle: Record<string, unknown> = {};

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class VacanteInexistenteError extends PostulacionError {
  readonly codigo = "VACANTE_NO_ENCONTRADA";

  constructor() {
    super("La vacante no existe o no está disponible");
  }
}

export class VacanteNoAdmiteRamasError extends PostulacionError {
  readonly codigo = "VACANTE_NO_ADMITE_POSTULACIONES";

  constructor() {
    super("La vacante ya no admite postulaciones");
  }
}

export class PostulacionDuplicadaError extends PostulacionError {
  readonly codigo = "YA_POSTULADO";
  override readonly detalle: { ramaId: string };

  constructor(ramaId: string) {
    super("Ya hay una postulación activa de esa persona a esta vacante.");
    this.detalle = { ramaId };
  }
}

export class CvNoDisponibleError extends PostulacionError {
  readonly codigo = "CV_NO_DISPONIBLE";

  constructor() {
    super("Esa versión de CV no se puede usar: tiene que tener un archivo y no estar archivada.");
  }
}

export class SinPerfilSalidaError extends PostulacionError {
  readonly codigo = "SIN_PERFIL_SALIDA";

  constructor() {
    super("Ese candidato no tiene un perfil de salida.");
  }
}

export class DestinoDeClonInvalidoError extends PostulacionError {
  readonly codigo = "DESTINO_DE_CLON_INVALIDO";

  constructor() {
    super("Esa rama no se puede clonar a ese tipo de vacante.");
  }
}

export class PostulacionArchivadaError extends PostulacionError {
  readonly codigo = "POSTULACION_ARCHIVADA";

  constructor() {
    super("Esta postulación está archivada.");
  }
}

export class PostulacionFinalizadaError extends PostulacionError {
  readonly codigo = "POSTULACION_FINALIZADA";

  constructor() {
    super("El proceso ya terminó: no admite nuevos hitos.");
  }
}

export class HitoNoEvaluableError extends PostulacionError {
  readonly codigo = "HITO_NO_EVALUABLE";

  constructor() {
    super("Solo las entrevistas de RRHH y técnicas llevan feedback.");
  }
}

export class FeedbackExistenteError extends PostulacionError {
  readonly codigo = "FEEDBACK_EXISTENTE";

  constructor() {
    super("Este hito ya tiene su feedback.");
  }
}

export class RamaSinResponsableError extends PostulacionError {
  readonly codigo = "POSTULACION_EXTERNA";

  constructor() {
    super("Es una postulación externa: no tiene reclutador para reasignar.");
  }
}

export class RecruiterInvalidoError extends PostulacionError {
  readonly codigo = "RECRUITER_INVALIDO";

  constructor() {
    super("La persona elegida no es un reclutador.");
  }
}

export class RecruiterSinCambiosError extends PostulacionError {
  readonly codigo = "RECRUITER_SIN_CAMBIOS";

  constructor() {
    super("Esa persona ya es la responsable.");
  }
}

export class PostulacionActivaError extends PostulacionError {
  readonly codigo = "POSTULACION_ACTIVA";

  constructor() {
    super("La postulación ya está activa.");
  }
}

export class PostulacionModificadaError extends PostulacionError {
  readonly codigo = "POSTULACION_MODIFICADA";

  constructor() {
    super("La postulación cambió mientras la editabas. Volvé a intentarlo.");
  }
}
