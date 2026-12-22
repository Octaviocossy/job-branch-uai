import { randomUUID } from "node:crypto";
import { type GuardarSuscripcionInput, MAX_SUSCRIPCIONES_ACTIVAS, type SuscripcionEstado, type Suscripcion as SuscripcionModel } from "@repo/models";
import { LimiteSuscripcionesError, SuscripcionDuplicadaError } from "./errors/publicaciones.errors";
import type { DatosVacante } from "./vacante";

export interface SuscripcionProps extends GuardarSuscripcionInput {
  id: string;
  usuarioId: string;
  estado: SuscripcionEstado;
  fechaCreacion: Date;
}

/** A Postulante's alert. The rules that involve the Postulante's other alerts receive them as `otras`. */
export class Suscripcion {
  constructor(private props: SuscripcionProps) {}

  static crear(usuarioId: string, criterios: GuardarSuscripcionInput, otras: readonly Suscripcion[], ahora: Date = new Date()): Suscripcion {
    const nueva = new Suscripcion({ ...criterios, id: randomUUID(), usuarioId, estado: "Activa", fechaCreacion: ahora });
    // The duplicate goes first: editing the existing alert is the way out even at the limit.
    nueva.exigirCriteriosUnicos(otras);
    exigirCupo(otras);

    return nueva;
  }

  get id(): string {
    return this.props.id;
  }

  get estado(): SuscripcionEstado {
    return this.props.estado;
  }

  get datos(): Readonly<SuscripcionProps> {
    return this.props;
  }

  editar(criterios: GuardarSuscripcionInput, otras: readonly Suscripcion[]): void {
    const editada = new Suscripcion({ ...this.props, ...criterios });
    editada.exigirCriteriosUnicos(otras);
    this.props = editada.props;
  }

  pausar(): void {
    this.props = { ...this.props, estado: "Pausada" };
  }

  activar(otras: readonly Suscripcion[]): void {
    if (this.props.estado === "Activa") {
      return;
    }

    exigirCupo(otras.filter((otra) => otra.id !== this.id));
    this.props = { ...this.props, estado: "Activa" };
  }

  /** At least one technology in common, and the modalidad and seniority the alert asks for, when it asks for one. */
  coincidirCon(vacante: Pick<DatosVacante, "tecnologias" | "modalidad" | "seniority">): boolean {
    const { tecnologias, modalidad, seniority } = this.props;

    return (
      tecnologias.some((tecnologia) => vacante.tecnologias.includes(tecnologia)) &&
      (modalidad === null || modalidad === vacante.modalidad) &&
      (seniority === null || seniority === vacante.seniority)
    );
  }

  mismosCriterios(otra: Suscripcion): boolean {
    const a = this.props;
    const b = otra.props;

    return (
      a.modalidad === b.modalidad &&
      a.seniority === b.seniority &&
      a.tecnologias.length === b.tecnologias.length &&
      a.tecnologias.every((tecnologia) => b.tecnologias.includes(tecnologia))
    );
  }

  toModel(): SuscripcionModel {
    return { ...this.props, fechaCreacion: this.props.fechaCreacion.toISOString() };
  }

  private exigirCriteriosUnicos(otras: readonly Suscripcion[]): void {
    const duplicada = otras.find((otra) => otra.id !== this.id && this.mismosCriterios(otra));

    if (duplicada) {
      throw new SuscripcionDuplicadaError(duplicada.id);
    }
  }
}

function exigirCupo(otras: readonly Suscripcion[]): void {
  if (otras.filter((otra) => otra.estado === "Activa").length >= MAX_SUSCRIPCIONES_ACTIVAS) {
    throw new LimiteSuscripcionesError(MAX_SUSCRIPCIONES_ACTIVAS);
  }
}
