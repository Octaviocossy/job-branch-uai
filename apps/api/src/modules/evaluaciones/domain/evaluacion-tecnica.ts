import { randomUUID } from "node:crypto";
import { type Evaluacion, type EvaluacionEstado, type HitoDeEvaluacionTipo, TERMINAL_STATUSES } from "@repo/models";
import { fechaHoraArgentina } from "../../../shared/time/fecha-argentina";
import { FechaLimiteInvalidaError, PlantillaNoActivaError } from "./errors/evaluaciones.errors";
import { type EstadoEvaluacion, estadoDe } from "./estado-evaluacion";
import type { RamaDeEvaluacion } from "./evaluaciones.repository";
import type { PlantillaTest } from "./plantilla-test";

/** A Hito of its branch that an evaluation asks to have recorded. */
export interface HitoDeEvaluacion {
  tipo: HitoDeEvaluacionTipo;
  observaciones: string;
  /** Null when the application acted on its own (SYSTEM). */
  autorId: string | null;
  momento: Date;
}

export interface EvaluacionProps {
  id: string;
  ramaId: string;
  plantilla: PlantillaTest;
  /** Who assigned it. Who corrects it is its branch's responsible Recruiter, which can change. */
  recruiterUsuarioId: string;
  fechaAsignacion: Date;
  fechaLimite: Date;
  fechaInicio: Date | null;
  fechaEntrega: Date | null;
  fechaVeredicto: Date | null;
  estado: EvaluacionEstado;
  puntajeObtenido: number | null;
  puntajeMaximo: number;
  aprobada: boolean | null;
}

/** How long before its deadline an evaluation is reminded. */
export const ANTICIPACION_RECORDATORIO_MS = 24 * 60 * 60 * 1000;

export interface Asignacion {
  ramaId: string;
  plantilla: PlantillaTest;
  recruiterUsuarioId: string;
  fechaLimite: Date;
}

/** One assignment of a PlantillaTest to a branch (RF22): its deadline, its single attempt and its verdict. */
export class EvaluacionTecnica {
  private estadoActual: EstadoEvaluacion;
  private hitos: HitoDeEvaluacion[] = [];

  private constructor(private readonly props: EvaluacionProps) {
    this.estadoActual = estadoDe(props.estado);
  }

  static asignar({ ramaId, plantilla, recruiterUsuarioId, fechaLimite }: Asignacion, ahora: Date): EvaluacionTecnica {
    if (plantilla.estado !== "Activa") {
      throw new PlantillaNoActivaError();
    }

    if (fechaLimite <= ahora) {
      throw new FechaLimiteInvalidaError();
    }

    const evaluacion = new EvaluacionTecnica({
      id: randomUUID(),
      ramaId,
      plantilla,
      recruiterUsuarioId,
      fechaAsignacion: ahora,
      fechaLimite,
      fechaInicio: null,
      fechaEntrega: null,
      fechaVeredicto: null,
      estado: "Asignada",
      puntajeObtenido: null,
      puntajeMaximo: plantilla.puntajeTotal(),
      aprobada: null,
    });
    const { titulo, version } = plantilla.datos;
    evaluacion.hitos.push({
      tipo: "Evaluación asignada",
      observaciones: `Test "${titulo}" v${version}, para entregar hasta el ${fechaHoraArgentina(fechaLimite)}.`,
      autorId: recruiterUsuarioId,
      momento: ahora,
    });

    return evaluacion;
  }

  static hidratar(props: EvaluacionProps): EvaluacionTecnica {
    return new EvaluacionTecnica(props);
  }

  get id(): string {
    return this.props.id;
  }

  get estado(): EvaluacionEstado {
    return this.estadoActual.nombre;
  }

  get datos(): Readonly<EvaluacionProps> {
    return { ...this.props, estado: this.estado };
  }

  /** Waiting to be taken or being taken: a branch holds at most one such evaluation of each template. */
  esVigente(): boolean {
    return this.estado === "Asignada" || this.estado === "EnCurso";
  }

  /**
   * Cancels it if its branch closed (invariant 32). An archived branch takes every one with it; one that reached
   * `Oferta` or `Rechazado`, even if it is open again, only the unfinished ones it had by then. A cancelled one keeps
   * no verdict, and one already corrected keeps its own.
   */
  cerrarConRama({ archivada, status, ultimoCierre }: Pick<RamaDeEvaluacion, "archivada" | "status" | "ultimoCierre">): void {
    if (archivada) {
      if (this.estado !== "Archivada") {
        this.estadoActual = this.estadoActual.archivar();
      }

      return;
    }

    const cerrada = TERMINAL_STATUSES.includes(status) || (ultimoCierre !== null && ultimoCierre > this.props.fechaAsignacion);

    if (cerrada && this.estadoActual.inconclusa) {
      this.estadoActual = this.estadoActual.archivar();
    }
  }

  /** Its deadline passed and it was never started. One already started is delivered instead (invariant 18). */
  estaVencida(ahora: Date): boolean {
    return this.estado === "Asignada" && this.props.fechaLimite <= ahora;
  }

  /**
   * Brings it up to date with its branch and the clock: the only place that decides what is overdue. A closed branch
   * wins over the deadline, so it is cancelled rather than expired. A second call changes nothing.
   */
  ponerAlDia(rama: Pick<RamaDeEvaluacion, "archivada" | "status" | "ultimoCierre">, ahora: Date): void {
    this.cerrarConRama(rama);

    if (!this.estaVencida(ahora)) {
      return;
    }

    this.estadoActual = this.estadoActual.vencer();
    this.hitos.push({
      tipo: "Evaluación vencida",
      observaciones: `Venció el ${fechaHoraArgentina(this.props.fechaLimite)} sin que se iniciara.`,
      autorId: null,
      momento: this.props.fechaLimite,
    });
  }

  /** Assigned with 24 hours of notice or less, the notice of the assignment has just said when it expires. */
  llevaRecordatorio(): boolean {
    return this.props.fechaLimite.getTime() - this.props.fechaAsignacion.getTime() > ANTICIPACION_RECORDATORIO_MS;
  }

  /** The Hitos recorded since the last call; whoever stores the evaluation appends them to its branch. */
  tomarHitos(): HitoDeEvaluacion[] {
    const hitos = this.hitos;
    this.hitos = [];

    return hitos;
  }

  /** As one of the parties of its branch reads it: the outcome shows only once there is a verdict. */
  toModel(rama: RamaDeEvaluacion, lectorId: string): Evaluacion {
    const { id, ramaId, plantilla, fechaAsignacion, fechaLimite, fechaInicio, fechaEntrega, fechaVeredicto, puntajeMaximo, puntajeObtenido, aprobada } = this.props;
    const { titulo, version, tecnologias, duracionMinutos, puntajeAprobacion, cantidadPreguntas } = plantilla.toResumen();
    const conVeredicto = fechaVeredicto !== null;

    return {
      id,
      ramaId,
      plantilla: { titulo, version, tecnologias, duracionMinutos, puntajeAprobacion, cantidadPreguntas },
      puesto: rama.puesto,
      empresa: rama.empresa,
      postulante: rama.postulante,
      estado: this.estado,
      fechaAsignacion: fechaAsignacion.toISOString(),
      fechaLimite: fechaLimite.toISOString(),
      fechaInicio: fechaInicio?.toISOString() ?? null,
      fechaEntrega: fechaEntrega?.toISOString() ?? null,
      fechaVeredicto: fechaVeredicto?.toISOString() ?? null,
      puntajeMaximo,
      puntajeObtenido: conVeredicto ? puntajeObtenido : null,
      aprobada: conVeredicto ? aprobada : null,
      puedeCorregir: rama.recruiterUsuarioId === lectorId,
    };
  }
}
