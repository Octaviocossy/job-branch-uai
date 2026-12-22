import type { ResultadoTecnologia as ResultadoTecnologiaModel, Tecnologia } from "@repo/models";

/** What a template asks for to be approved: `puntajeAprobacion` out of its `puntajeTotal`. */
export interface CorteDePlantilla {
  puntajeAprobacion: number;
  puntajeTotal: number;
}

export interface PuntosDeTecnologia {
  tecnologia: Tecnologia;
  puntajeObtenido: number;
  puntajeMaximo: number;
}

/** The score of one corrected evaluation for one technology (RF25). */
export class ResultadoTecnologia {
  private constructor(
    readonly tecnologia: Tecnologia,
    readonly puntajeObtenido: number,
    readonly puntajeMaximo: number,
    readonly aprobada: boolean,
  ) {}

  /** Approved at the proportion its template requires overall. */
  static evaluar({ tecnologia, puntajeObtenido, puntajeMaximo }: PuntosDeTecnologia, { puntajeAprobacion, puntajeTotal }: CorteDePlantilla): ResultadoTecnologia {
    // Whole numbers, with no division: exactly the proportion must not fail for a rounding.
    const aprobada = puntajeObtenido * puntajeTotal >= puntajeAprobacion * puntajeMaximo;

    return new ResultadoTecnologia(tecnologia, puntajeObtenido, puntajeMaximo, aprobada);
  }

  /** Whole, rounded down so that one short of the cut never reads as having reached it. */
  porcentaje(): number {
    return Math.floor((this.puntajeObtenido * 100) / this.puntajeMaximo);
  }

  toModel(): ResultadoTecnologiaModel {
    const { tecnologia, puntajeObtenido, puntajeMaximo, aprobada } = this;

    return { tecnologia, puntajeObtenido, puntajeMaximo, aprobada };
  }
}
