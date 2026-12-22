/** Applying to a published vacancy was refused; `codigo` lets a client tell the cases apart. */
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
    super("Ya tenés una postulación activa a esta vacante");
    this.detalle = { ramaId };
  }
}

export class CvNoDisponibleError extends PostulacionError {
  readonly codigo = "CV_NO_DISPONIBLE";

  constructor() {
    super("Esa versión de CV no está disponible para postularte");
  }
}
