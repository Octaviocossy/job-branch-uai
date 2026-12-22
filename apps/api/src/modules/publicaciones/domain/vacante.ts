import { randomUUID } from "node:crypto";
import type { Modalidad, Seniority, VacanteEstado, Vacante as VacanteModel } from "@repo/models";
import { FechaVencimientoInvalidaError, TransicionVacanteInvalidaError, VacanteIncompletaError } from "./errors/publicaciones.errors";

const RANGO_SALARIAL_SIN_ESPECIFICAR = "No especificado";

export interface DatosVacante {
  titulo: string;
  empresa: string | null;
  descripcion: string;
  tecnologias: string[];
  modalidad: Modalidad | null;
  seniority: Seniority | null;
  fechaVencimiento: string | null;
}

export interface VacanteProps extends DatosVacante {
  id: string;
  recruiterUsuarioId: string;
  empresaId: string | null;
  rangoSalarial: string;
  estado: VacanteEstado;
  fechaPublicacion: Date | null;
  fechaCierre: Date | null;
}

/**
 * A vacancy published in JobBranch, with its life cycle. An external vacancy (one a Postulante typed) has none, and is
 * never represented by this class.
 */
export class Vacante {
  /** The state its row holds. It differs from `estado` between the expiry date and the job that records it. */
  readonly estadoPersistido: VacanteEstado;

  private constructor(private props: VacanteProps) {
    this.estadoPersistido = props.estado;
  }

  static borrador(recruiterUsuarioId: string, datos: DatosVacante): Vacante {
    return new Vacante({
      ...datos,
      id: randomUUID(),
      recruiterUsuarioId,
      empresaId: null,
      rangoSalarial: RANGO_SALARIAL_SIN_ESPECIFICAR,
      estado: "Borrador",
      fechaPublicacion: null,
      fechaCierre: null,
    });
  }

  /** Rebuilds a stored vacancy; one whose expiry date has passed is already Vencida, whatever its row says. */
  static hidratar(props: VacanteProps, hoy: string): Vacante {
    const vacante = new Vacante(props);
    const vencible = props.estado === "Publicada" || props.estado === "Pausada";

    if (vencible && props.fechaVencimiento !== null && props.fechaVencimiento < hoy) {
      vacante.props = { ...props, estado: "Vencida" };
    }

    return vacante;
  }

  get id(): string {
    return this.props.id;
  }

  get estado(): VacanteEstado {
    return this.props.estado;
  }

  get datos(): Readonly<VacanteProps> {
    return this.props;
  }

  editar(datos: DatosVacante): void {
    this.exigirEstado(["Borrador"], "editar");
    // The company is stored by id: a new name has to be resolved again.
    const empresaId = datos.empresa === this.props.empresa ? this.props.empresaId : null;
    this.props = { ...this.props, ...datos, empresaId };
  }

  publicar(hoy: string, ahora: Date): void {
    this.exigirEstado(["Borrador"], "publicar");
    this.exigirCompleta();
    this.exigirFechaFutura(this.props.fechaVencimiento, hoy);
    this.props = { ...this.props, estado: "Publicada", fechaPublicacion: ahora };
  }

  pausar(): void {
    this.exigirEstado(["Publicada"], "pausar");
    this.props = { ...this.props, estado: "Pausada" };
  }

  reanudar(): void {
    this.exigirEstado(["Pausada"], "reanudar");
    this.props = { ...this.props, estado: "Publicada" };
  }

  /** Keeps `fechaPublicacion`: only the first publication notifies the subscribers. */
  renovar(fechaVencimiento: string, hoy: string): void {
    this.exigirEstado(["Vencida"], "renovar");
    this.exigirFechaFutura(fechaVencimiento, hoy);
    this.props = { ...this.props, estado: "Publicada", fechaVencimiento };
  }

  cerrar(ahora: Date): void {
    this.exigirEstado(["Publicada", "Pausada", "Vencida"], "cerrar");
    this.props = { ...this.props, estado: "Cerrada", fechaCierre: ahora };
  }

  descartarBorrador(): void {
    this.exigirEstado(["Borrador"], "descartar");
  }

  /** The expiry date is the last day it can be applied to; past it the vacancy hydrates as Vencida. */
  admiteRamas(): boolean {
    return this.props.estado === "Publicada";
  }

  toModel(): VacanteModel {
    const { tecnologias, empresa: _empresa, fechaPublicacion, fechaCierre, ...resto } = this.props;

    return {
      ...resto,
      tecnologiasRequeridas: tecnologias,
      fechaPublicacion: fechaPublicacion?.toISOString() ?? null,
      fechaCierre: fechaCierre?.toISOString() ?? null,
    };
  }

  private exigirEstado(permitidos: VacanteEstado[], accion: string): void {
    if (!permitidos.includes(this.props.estado)) {
      throw new TransicionVacanteInvalidaError(this.props.estado, accion);
    }
  }

  private exigirCompleta(): void {
    const { empresa, descripcion, tecnologias, modalidad, seniority, fechaVencimiento } = this.props;
    const faltantes = Object.entries({ empresa, descripcion, tecnologias: tecnologias.length, modalidad, seniority, fechaVencimiento })
      .filter(([, valor]) => !valor)
      .map(([campo]) => campo);

    if (faltantes.length > 0) {
      throw new VacanteIncompletaError(faltantes);
    }
  }

  private exigirFechaFutura(fecha: string | null, hoy: string): void {
    if (fecha === null || fecha <= hoy) {
      throw new FechaVencimientoInvalidaError();
    }
  }
}
