import type { CorreccionManual } from "./correccion-manual";

export interface RespuestaProps {
  id: string;
  preguntaId: string;
  /** The id of the chosen option, or the code. */
  contenido: string;
  fechaRespuesta: Date;
  /** Null until it is scored. */
  puntajeAsignado: number | null;
  /** Whether a person scores it, not the system. It stays true once somebody has. */
  requiereRevision: boolean;
  /** Its CorreccionManual, once a person scored it. */
  correccion?: CorreccionManual | null;
}

/** The Postulante's answer to one Pregunta within an EvaluacionTecnica. */
export class RespuestaCandidato {
  constructor(private readonly props: RespuestaProps) {}

  get id(): string {
    return this.props.id;
  }

  get preguntaId(): string {
    return this.props.preguntaId;
  }

  get contenido(): string {
    return this.props.contenido;
  }

  get puntajeAsignado(): number | null {
    return this.props.puntajeAsignado;
  }

  get requiereRevision(): boolean {
    return this.props.requiereRevision;
  }

  get correccion(): CorreccionManual | null {
    return this.props.correccion ?? null;
  }

  /** Only spaces count as nothing answered. */
  get enBlanco(): boolean {
    return this.props.contenido.trim() === "";
  }

  get datos(): Readonly<RespuestaProps> {
    return { ...this.props };
  }

  /** Null means that a person has to score it. */
  asignarPuntaje(puntaje: number | null): void {
    this.props.puntajeAsignado = puntaje;
    this.props.requiereRevision = puntaje === null;
  }

  /** Keeps the correction in place of any earlier one, and takes its score. */
  aplicarCorreccion(correccion: CorreccionManual): void {
    this.props.correccion = correccion;
    this.props.puntajeAsignado = correccion.puntajeAjustado;
  }
}
