export interface CorreccionManualProps {
  id: string;
  evaluadorId: string;
  fechaCorreccion: Date;
  observaciones: string;
  puntajeAjustado: number;
}

/** A Recruiter's score of one RespuestaCandidato to a code item, against its rubric (RF24). */
export class CorreccionManual {
  constructor(private readonly props: CorreccionManualProps) {}

  get id(): string {
    return this.props.id;
  }

  get evaluadorId(): string {
    return this.props.evaluadorId;
  }

  get fechaCorreccion(): Date {
    return this.props.fechaCorreccion;
  }

  get observaciones(): string {
    return this.props.observaciones;
  }

  get puntajeAjustado(): number {
    return this.props.puntajeAjustado;
  }

  get datos(): Readonly<CorreccionManualProps> {
    return { ...this.props };
  }
}
