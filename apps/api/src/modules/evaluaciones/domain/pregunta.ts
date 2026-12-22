import { randomUUID } from "node:crypto";
import type { PreguntaIntento, PreguntaModel, Tecnologia } from "@repo/models";
import type { RespuestaCandidato } from "./respuesta-candidato";

export class OpcionRespuesta {
  constructor(
    readonly id: string,
    readonly texto: string,
    readonly esCorrecta: boolean,
  ) {}
}

export interface DatosPregunta {
  id: string;
  enunciado: string;
  puntaje: number;
  /** One of its template's technologies; null counts only toward the overall score. */
  tecnologia: Tecnologia | null;
}

/** One scored item of a PlantillaTest. */
export abstract class Pregunta {
  abstract readonly tipo: PreguntaModel["tipo"];
  readonly id: string;
  readonly enunciado: string;
  readonly puntaje: number;
  readonly tecnologia: Tecnologia | null;

  constructor({ id, enunciado, puntaje, tecnologia }: DatosPregunta) {
    this.id = id;
    this.enunciado = enunciado;
    this.puntaje = puntaje;
    this.tecnologia = tecnologia;
  }

  /** What it still lacks for its template to be published; empty when nothing does. */
  abstract problemas(): string[];

  /** The same question under new ids, for another version of the template. */
  abstract copiar(): Pregunta;

  abstract toModel(): PreguntaModel;

  /** The score of its answer, or of having none; null means a person has to score it. */
  abstract corregir(respuesta: RespuestaCandidato | null): number | null;

  /** Whether `contenido` can be an answer to it. */
  abstract admite(contenido: string): boolean;

  /** As the Postulante reads it while taking the test, without its key (invariant 31). */
  abstract toIntento(respuesta: string | null): PreguntaIntento;

  protected datosBase(): DatosPregunta {
    return { id: this.id, enunciado: this.enunciado, puntaje: this.puntaje, tecnologia: this.tecnologia };
  }
}

/** Corrects itself against its only correct OpcionRespuesta. */
export class PreguntaOpcionMultiple extends Pregunta {
  readonly tipo = "opcion_multiple";

  constructor(
    datos: DatosPregunta,
    readonly opciones: readonly OpcionRespuesta[],
  ) {
    super(datos);
  }

  problemas(): string[] {
    const problemas: string[] = [];

    if (this.opciones.length < 2) {
      problemas.push("Necesita al menos dos opciones");
    }

    if (this.opciones.filter((opcion) => opcion.esCorrecta).length !== 1) {
      problemas.push("Marcá exactamente una opción correcta");
    }

    return problemas;
  }

  copiar(): PreguntaOpcionMultiple {
    return new PreguntaOpcionMultiple(
      { ...this.datosBase(), id: randomUUID() },
      this.opciones.map((opcion) => new OpcionRespuesta(randomUUID(), opcion.texto, opcion.esCorrecta)),
    );
  }

  toModel(): PreguntaModel {
    return { ...this.datosBase(), tipo: this.tipo, opciones: this.opciones.map(({ id, texto, esCorrecta }) => ({ id, texto, esCorrecta })) };
  }

  corregir(respuesta: RespuestaCandidato | null): number {
    const elegida = this.opciones.find((opcion) => opcion.id === respuesta?.contenido);

    return elegida?.esCorrecta ? this.puntaje : 0;
  }

  admite(contenido: string): boolean {
    return this.opciones.some((opcion) => opcion.id === contenido);
  }

  toIntento(respuesta: string | null): PreguntaIntento {
    return { ...this.datosBase(), tipo: this.tipo, respuesta, opciones: this.opciones.map(({ id, texto }) => ({ id, texto })) };
  }
}

export interface DatosPreguntaCodigo extends DatosPregunta {
  lenguaje: string;
  rubrica: string;
  plantillaCodigo: string | null;
}

/** A code item: never executed, a Recruiter scores it against its rubric. */
export class PreguntaCodigo extends Pregunta {
  readonly tipo = "codigo";
  readonly lenguaje: string;
  readonly rubrica: string;
  readonly plantillaCodigo: string | null;

  constructor(datos: DatosPreguntaCodigo) {
    super(datos);
    this.lenguaje = datos.lenguaje;
    this.rubrica = datos.rubrica;
    this.plantillaCodigo = datos.plantillaCodigo;
  }

  problemas(): string[] {
    const problemas: string[] = [];

    if (!this.lenguaje) {
      problemas.push("Indicá el lenguaje");
    }

    if (!this.rubrica) {
      problemas.push("Escribí la rúbrica");
    }

    return problemas;
  }

  copiar(): PreguntaCodigo {
    return new PreguntaCodigo({ ...this.datosBase(), id: randomUUID(), lenguaje: this.lenguaje, rubrica: this.rubrica, plantillaCodigo: this.plantillaCodigo });
  }

  toModel(): PreguntaModel {
    return { ...this.datosBase(), tipo: this.tipo, lenguaje: this.lenguaje, rubrica: this.rubrica, plantillaCodigo: this.plantillaCodigo };
  }

  /** A blank item scores zero; code is never executed, so anything else is a person's to score. */
  corregir(respuesta: RespuestaCandidato | null): number | null {
    return !respuesta || respuesta.enBlanco ? 0 : null;
  }

  admite(): boolean {
    return true;
  }

  toIntento(respuesta: string | null): PreguntaIntento {
    return { ...this.datosBase(), tipo: this.tipo, respuesta, lenguaje: this.lenguaje, plantillaCodigo: this.plantillaCodigo };
  }
}
