import { randomUUID } from "node:crypto";
import {
  type Correccion,
  type Evaluacion,
  type EvaluacionEstado,
  type HitoDeEvaluacionTipo,
  type Intento,
  type ItemCorreccion,
  TERMINAL_STATUSES,
  type Tecnologia,
} from "@repo/models";
import { fechaHoraArgentina } from "../../../shared/time/fecha-argentina";
import { CorreccionManual } from "./correccion-manual";
import {
  CorreccionIncompletaError,
  FechaLimiteInvalidaError,
  IntentoCerradoError,
  PlantillaNoActivaError,
  PuntajeFueraDeRangoError,
  RespuestaInvalidaError,
  RespuestaNoCorregibleError,
} from "./errors/evaluaciones.errors";
import { type EstadoEvaluacion, estadoDe } from "./estado-evaluacion";
import type { RamaDeEvaluacion } from "./evaluaciones.repository";
import type { PlantillaTest } from "./plantilla-test";
import { PreguntaCodigo } from "./pregunta";
import { RespuestaCandidato } from "./respuesta-candidato";
import { ResultadoTecnologia } from "./resultado-tecnologia";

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
  /** At most one per Pregunta; an unanswered one has none. */
  respuestas: readonly RespuestaCandidato[];
}

/** An answer that changed since the evaluation was read; `respuesta` is null when it was cleared. */
export interface CambioDeRespuesta {
  preguntaId: string;
  respuesta: RespuestaCandidato | null;
}

/** How long before its deadline an evaluation is reminded. */
export const ANTICIPACION_RECORDATORIO_MS = 24 * 60 * 60 * 1000;

export interface Asignacion {
  ramaId: string;
  plantilla: PlantillaTest;
  recruiterUsuarioId: string;
  fechaLimite: Date;
}

/** What a Recruiter enters to score one code item. */
export interface Calificacion {
  puntaje: number;
  observaciones: string;
  evaluadorId: string;
}

/** One assignment of a PlantillaTest to a branch (RF22): its deadline, its single attempt and its verdict. */
export class EvaluacionTecnica {
  private estadoActual: EstadoEvaluacion;
  private hitos: HitoDeEvaluacion[] = [];
  private readonly respuestas: Map<string, RespuestaCandidato>;
  private readonly respuestasCambiadas = new Set<string>();
  private evaluador: string | null = null;

  private constructor(private readonly props: EvaluacionProps) {
    this.estadoActual = estadoDe(props.estado);
    this.respuestas = new Map(props.respuestas.map((respuesta) => [respuesta.preguntaId, respuesta]));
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
      respuestas: [],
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
    return { ...this.props, estado: this.estado, respuestas: [...this.respuestas.values()] };
  }

  /** Who issued the verdict just reached; null when the application did. Not stored: only the event carries it. */
  get evaluadorId(): string | null {
    return this.evaluador;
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

  /** When its attempt ends: its duration after it started, or its deadline if that comes first. Null before it starts. */
  fin(): Date | null {
    const { fechaInicio, fechaLimite, plantilla } = this.props;

    if (fechaInicio === null) {
      return null;
    }

    const porDuracion = fechaInicio.getTime() + plantilla.datos.duracionMinutos * 60_000;

    return new Date(Math.min(porDuracion, fechaLimite.getTime()));
  }

  /** Whole seconds of the attempt left, rounded up so that a countdown never reaches zero before the server does. */
  tiempoRestante(ahora: Date): number {
    const fin = this.fin();

    return fin ? Math.max(0, Math.ceil((fin.getTime() - ahora.getTime()) / 1000)) : 0;
  }

  /** Starts its only attempt (invariant 18). */
  iniciar(ahora: Date): void {
    this.estadoActual = this.estadoActual.iniciar();
    this.props.fechaInicio = ahora;
  }

  /** Saves the answer to one Pregunta, replacing any earlier one; an empty `contenido` removes it. */
  registrarRespuesta(preguntaId: string, contenido: string, ahora: Date): void {
    this.estadoActual = this.estadoActual.responder();
    const fin = this.fin();

    if (fin && fin <= ahora) {
      throw new IntentoCerradoError("EnCurso");
    }

    const pregunta = this.props.plantilla.datos.preguntas.find((candidata) => candidata.id === preguntaId);

    if (!pregunta || (contenido !== "" && !pregunta.admite(contenido))) {
      throw new RespuestaInvalidaError();
    }

    this.respuestasCambiadas.add(preguntaId);

    if (contenido === "") {
      this.respuestas.delete(preguntaId);
      return;
    }

    const id = this.respuestas.get(preguntaId)?.id ?? randomUUID();
    this.respuestas.set(preguntaId, new RespuestaCandidato({ id, preguntaId, contenido, fechaRespuesta: ahora, puntajeAsignado: null, requiereRevision: false }));
  }

  /**
   * Delivers the attempt and corrects what corrects itself. `autorId` is the Postulante, or null when the time ran out
   * and the application delivered what had been answered.
   */
  entregar(momento: Date, autorId: string | null): void {
    this.estadoActual = this.estadoActual.entregar();
    this.props.fechaEntrega = momento;

    const { titulo, preguntas } = this.props.plantilla.datos;
    const respondidas = [...this.respuestas.values()].filter((respuesta) => !respuesta.enBlanco).length;
    const cuantas = `${respondidas} de ${preguntas.length} preguntas respondidas.`;
    this.hitos.push({
      tipo: "Evaluación entregada",
      observaciones: autorId ? `Entregó "${titulo}" con ${cuantas}` : `Se entregó automáticamente al agotarse el tiempo, con ${cuantas}`,
      autorId,
      momento,
    });

    this.corregirAutomaticamente(momento);
  }

  /** Scores every answer; with none left for a person, the verdict is immediate (invariant 19). */
  private corregirAutomaticamente(momento: Date): void {
    this.estadoActual = this.estadoActual.corregirAutomaticamente();

    for (const pregunta of this.props.plantilla.datos.preguntas) {
      const respuesta = this.respuestas.get(pregunta.id);

      if (respuesta) {
        respuesta.asignarPuntaje(pregunta.corregir(respuesta));
        this.respuestasCambiadas.add(pregunta.id);
      }
    }

    if ([...this.respuestas.values()].some((respuesta) => respuesta.requiereRevision)) {
      this.estadoActual = this.estadoActual.enviarARevision();
      return;
    }

    this.emitirVeredicto(momento, null);
  }

  /** Scores one answered code item, or scores it again: until the verdict it is a draft (RF24). */
  calificar(respuestaId: string, { puntaje, observaciones, evaluadorId }: Calificacion, ahora: Date): void {
    this.estadoActual = this.estadoActual.calificar();
    const respuesta = [...this.respuestas.values()].find((candidata) => candidata.id === respuestaId);
    const pregunta = this.props.plantilla.datos.preguntas.find((candidata) => candidata.id === respuesta?.preguntaId);

    if (!respuesta?.requiereRevision || !pregunta) {
      throw new RespuestaNoCorregibleError();
    }

    if (puntaje < 0 || puntaje > pregunta.puntaje) {
      throw new PuntajeFueraDeRangoError(pregunta.puntaje);
    }

    const id = respuesta.correccion?.id ?? randomUUID();
    respuesta.aplicarCorreccion(new CorreccionManual({ id, evaluadorId, fechaCorreccion: ahora, observaciones, puntajeAjustado: puntaje }));
    this.respuestasCambiadas.add(respuesta.preguntaId);
  }

  /** Adds up the scores against the template's cut. `evaluadorId` is null when no person had to score anything. */
  emitirVeredicto(momento: Date, evaluadorId: string | null): void {
    const siguiente = this.estadoActual.emitirVeredicto();
    const pendientes = [...this.respuestas.values()].filter((respuesta) => respuesta.requiereRevision && !respuesta.correccion).length;

    if (pendientes > 0) {
      throw new CorreccionIncompletaError(pendientes);
    }

    this.estadoActual = siguiente;
    const { titulo, puntajeAprobacion } = this.props.plantilla.datos;
    const puntaje = [...this.respuestas.values()].reduce((total, respuesta) => total + (respuesta.puntajeAsignado ?? 0), 0);
    const aprobada = puntaje >= puntajeAprobacion;
    this.props.puntajeObtenido = puntaje;
    this.props.aprobada = aprobada;
    this.props.fechaVeredicto = momento;
    this.evaluador = evaluadorId;
    this.hitos.push({
      tipo: "Evaluación corregida",
      observaciones: `${aprobada ? "Aprobó" : "No aprobó"} "${titulo}" con ${puntaje} de ${this.props.puntajeMaximo} puntos (corte: ${puntajeAprobacion}).`,
      autorId: evaluadorId,
      momento,
    });
  }

  /**
   * The score of each technology that a question of its template declares, answered or not, sorted by name (RF25).
   * Empty until there is a verdict, and when no question declares one.
   */
  puntajePorTecnologia(): ResultadoTecnologia[] {
    const { plantilla, fechaVeredicto } = this.props;

    if (fechaVeredicto === null) {
      return [];
    }

    const puntos = new Map<Tecnologia, { puntajeObtenido: number; puntajeMaximo: number }>();

    for (const { id, tecnologia, puntaje } of plantilla.datos.preguntas) {
      if (tecnologia === null) {
        continue;
      }

      const { puntajeObtenido, puntajeMaximo } = puntos.get(tecnologia) ?? { puntajeObtenido: 0, puntajeMaximo: 0 };
      puntos.set(tecnologia, { puntajeObtenido: puntajeObtenido + (this.respuestas.get(id)?.puntajeAsignado ?? 0), puntajeMaximo: puntajeMaximo + puntaje });
    }

    const corte = { puntajeAprobacion: plantilla.datos.puntajeAprobacion, puntajeTotal: plantilla.puntajeTotal() };

    return [...puntos].sort(([una], [otra]) => una.localeCompare(otra)).map(([tecnologia, suma]) => ResultadoTecnologia.evaluar({ tecnologia, ...suma }, corte));
  }

  /**
   * Brings it up to date with its branch and the clock: the only place that decides what is overdue. A closed branch
   * wins over the clock, so it is cancelled rather than expired or delivered. A second call changes nothing.
   */
  ponerAlDia(rama: Pick<RamaDeEvaluacion, "archivada" | "status" | "ultimoCierre">, ahora: Date): void {
    this.cerrarConRama(rama);
    const fin = this.fin();

    if (this.estado === "EnCurso" && fin && fin <= ahora) {
      // Dated at the end of the attempt, not at whenever it was noticed.
      this.entregar(fin, null);
      return;
    }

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

  /** The answers changed since the last call; whoever stores the evaluation writes them. */
  tomarRespuestas(): CambioDeRespuesta[] {
    const cambios = [...this.respuestasCambiadas].map((preguntaId) => ({ preguntaId, respuesta: this.respuestas.get(preguntaId) ?? null }));
    this.respuestasCambiadas.clear();

    return cambios;
  }

  /** The attempt as its Postulante reads it: the questions without their key, each with its answer so far. */
  toIntento({ puesto, empresa }: Pick<RamaDeEvaluacion, "puesto" | "empresa">, ahora: Date): Intento {
    const { titulo, version, preguntas } = this.props.plantilla.datos;

    return {
      evaluacionId: this.id,
      titulo,
      version,
      puesto,
      empresa,
      segundosRestantes: this.tiempoRestante(ahora),
      preguntas: preguntas.map((pregunta) => pregunta.toIntento(this.respuestas.get(pregunta.id)?.contenido ?? null)),
    };
  }

  /**
   * As whoever scores it reads it: the answered code items with their rubrics and what was scored so far, and what the
   * system scored on its own. `evaluadores` names, by its Usuario, whoever scored each item.
   */
  toCorreccion(rama: RamaDeEvaluacion, lectorId: string, evaluadores: ReadonlyMap<string, string>): Correccion {
    const items: ItemCorreccion[] = [];
    let maximoDeItems = 0;
    let corregido = 0;

    for (const pregunta of this.props.plantilla.datos.preguntas) {
      const respuesta = this.respuestas.get(pregunta.id);

      if (!(pregunta instanceof PreguntaCodigo) || !respuesta?.requiereRevision) {
        continue;
      }

      const { correccion } = respuesta;
      maximoDeItems += pregunta.puntaje;
      corregido += correccion?.puntajeAjustado ?? 0;
      items.push({
        respuestaId: respuesta.id,
        enunciado: pregunta.enunciado,
        tecnologia: pregunta.tecnologia,
        lenguaje: pregunta.lenguaje,
        rubrica: pregunta.rubrica,
        contenido: respuesta.contenido,
        puntajeMaximo: pregunta.puntaje,
        correccion: correccion && {
          puntaje: correccion.puntajeAjustado,
          observaciones: correccion.observaciones,
          evaluador: evaluadores.get(correccion.evaluadorId) ?? "",
          fecha: correccion.fechaCorreccion.toISOString(),
        },
      });
    }

    const obtenido = [...this.respuestas.values()].reduce((total, respuesta) => total + (respuesta.requiereRevision ? 0 : (respuesta.puntajeAsignado ?? 0)), 0);

    return {
      evaluacion: this.toModel(rama, lectorId),
      automatico: { obtenido, maximo: this.props.puntajeMaximo - maximoDeItems },
      puntajeParcial: obtenido + corregido,
      items,
    };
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
