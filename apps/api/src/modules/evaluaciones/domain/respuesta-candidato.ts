export interface RespuestaProps {
  id: string;
  preguntaId: string;
  /** The id of the chosen option, or the code. */
  contenido: string;
  fechaRespuesta: Date;
  /** Null until it is scored. */
  puntajeAsignado: number | null;
  /** Whether it waits for a CorreccionManual. */
  requiereRevision: boolean;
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
}
