import { randomUUID } from "node:crypto";
import type { PlantillaEstado, PlantillaModalidad, PlantillaResumen, PlantillaTest as PlantillaTestModel, ProblemaPlantilla, Tecnologia } from "@repo/models";
import { PlantillaEnUsoError, PlantillaIncompletaError, TransicionPlantillaInvalidaError } from "./errors/evaluaciones.errors";
import type { Pregunta } from "./pregunta";

const PRIMERA_VERSION = "1.0";

export interface DatosPlantilla {
  titulo: string;
  descripcion: string | null;
  tecnologias: Tecnologia[];
  duracionMinutos: number;
  puntajeAprobacion: number;
  /** In the order they are asked. */
  preguntas: readonly Pregunta[];
}

export interface PlantillaProps extends DatosPlantilla {
  id: string;
  /** Shared by every version of one template. */
  familiaId: string;
  version: string;
  activa: boolean;
  /** Null until first published. */
  fechaPublicacion: Date | null;
  /** How many evaluations were assigned from this version. Read with it, never written. */
  evaluaciones: number;
}

/**
 * One version of a reusable test (RF21). Its three states come from `activa` and the publication date: never published
 * is Borrador, published and active is Activa, published and no longer active is Archivada.
 */
export class PlantillaTest {
  private constructor(private props: PlantillaProps) {}

  static borrador(datos: DatosPlantilla): PlantillaTest {
    const id = randomUUID();

    return new PlantillaTest({ ...datos, id, familiaId: id, version: PRIMERA_VERSION, activa: false, fechaPublicacion: null, evaluaciones: 0 });
  }

  static hidratar(props: PlantillaProps): PlantillaTest {
    return new PlantillaTest(props);
  }

  get id(): string {
    return this.props.id;
  }

  get estado(): PlantillaEstado {
    if (this.props.activa) {
      return "Activa";
    }

    return this.props.fechaPublicacion === null ? "Borrador" : "Archivada";
  }

  /** The mix of its Preguntas; null with none. */
  get modalidad(): PlantillaModalidad | null {
    const tipos = new Set(this.props.preguntas.map((pregunta) => pregunta.tipo));

    if (tipos.size > 1) {
      return "Mixta";
    }

    if (tipos.size === 0) {
      return null;
    }

    return tipos.has("codigo") ? "Código" : "Opción múltiple";
  }

  get datos(): Readonly<PlantillaProps> {
    return this.props;
  }

  puntajeTotal(): number {
    return sumarPuntajes(this.props.preguntas);
  }

  /** An Activa has to stay publishable: it is offered as it is. Once assigned it is not edited at all. */
  editar(datos: DatosPlantilla): void {
    this.exigirEstado(["Borrador", "Activa"], "editar");

    if (this.props.evaluaciones > 0) {
      throw new PlantillaEnUsoError();
    }

    if (this.estado === "Activa") {
      exigirPublicable(datos);
    }

    this.props = { ...this.props, ...datos };
  }

  publicar(ahora: Date): void {
    this.exigirEstado(["Borrador"], "publicar");
    exigirPublicable(this.props);
    this.props = { ...this.props, activa: true, fechaPublicacion: ahora };
  }

  archivar(): void {
    this.exigirEstado(["Activa"], "archivar");
    this.props = { ...this.props, activa: false };
  }

  /** A draft of the next version of the same template. `versiones` are the numbers the template already has. */
  clonarVersion(versiones: readonly string[]): PlantillaTest {
    this.exigirEstado(["Activa", "Archivada"], "derivar");
    const ultima = Math.max(...[this.props.version, ...versiones].map(numeroMenor));

    return new PlantillaTest({
      ...this.props,
      id: randomUUID(),
      version: `1.${ultima + 1}`,
      activa: false,
      fechaPublicacion: null,
      evaluaciones: 0,
      tecnologias: [...this.props.tecnologias],
      preguntas: this.props.preguntas.map((pregunta) => pregunta.copiar()),
    });
  }

  /** Only a template never published can be deleted. */
  descartar(): void {
    this.exigirEstado(["Borrador"], "descartar");
  }

  toResumen(): PlantillaResumen {
    const { id, titulo, version, tecnologias, duracionMinutos, puntajeAprobacion, preguntas, evaluaciones } = this.props;

    return {
      id,
      titulo,
      version,
      estado: this.estado,
      modalidad: this.modalidad,
      tecnologias,
      duracionMinutos,
      puntajeAprobacion,
      puntajeTotal: this.puntajeTotal(),
      cantidadPreguntas: preguntas.length,
      evaluaciones,
    };
  }

  toModel(): PlantillaTestModel {
    const { descripcion, fechaPublicacion, preguntas } = this.props;

    return {
      ...this.toResumen(),
      descripcion,
      fechaPublicacion: fechaPublicacion?.toISOString() ?? null,
      preguntas: preguntas.map((pregunta) => pregunta.toModel()),
    };
  }

  private exigirEstado(permitidos: PlantillaEstado[], accion: string): void {
    if (!permitidos.includes(this.estado)) {
      throw new TransicionPlantillaInvalidaError(this.estado, accion);
    }
  }
}

function sumarPuntajes(preguntas: readonly Pregunta[]): number {
  return preguntas.reduce((total, pregunta) => total + pregunta.puntaje, 0);
}

/** "1.10" is version 10, which comes after "1.9". */
function numeroMenor(version: string): number {
  return Number(version.split(".")[1]);
}

/** The rules of publication (RF_Core_21), all checked so that everything to fix is reported at once. */
function exigirPublicable({ tecnologias, preguntas, puntajeAprobacion }: DatosPlantilla): void {
  const problemas: ProblemaPlantilla[] = [];
  const total = sumarPuntajes(preguntas);

  if (tecnologias.length === 0) {
    problemas.push({ campo: "tecnologias", mensaje: "Elegí al menos una tecnología" });
  }

  if (preguntas.length === 0) {
    problemas.push({ campo: "preguntas", mensaje: "Agregá al menos una pregunta" });
  }

  if (puntajeAprobacion > total) {
    problemas.push({ campo: "puntajeAprobacion", mensaje: `El puntaje de aprobación no puede superar los ${total} puntos de la plantilla` });
  }

  preguntas.forEach((pregunta, indice) => {
    problemas.push(...pregunta.problemas().map((mensaje) => ({ campo: `preguntas.${indice}`, mensaje })));
  });

  if (problemas.length > 0) {
    throw new PlantillaIncompletaError(problemas);
  }
}
