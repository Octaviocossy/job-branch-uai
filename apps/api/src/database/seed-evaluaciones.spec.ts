import { guardarPlantillaSchema } from "@repo/models";
import { describe, expect, it } from "vitest";
import { makeRama } from "../../test/setup/evaluaciones-doubles";
import { PlantillaIncompletaError } from "../modules/evaluaciones/domain/errors/evaluaciones.errors";
import { hoyArgentina } from "../shared/time/fecha-argentina";
import { type EvaluacionDemo, evaluacionesDemo, instantesDeSusHitos, plantillasDemo } from "./seed-evaluaciones";

const AHORA = new Date("2026-12-22T15:00:00Z");
const DIA_MS = 24 * 60 * 60 * 1000;

/** The evaluations of the seed, taken to their state as `seed.ts` does, each with what it is for. */
function sembradas() {
  const plantillas = plantillasDemo(AHORA);

  return evaluacionesDemo(AHORA).map((demo) => {
    const rama = makeRama({ id: demo.puesto, ultimoCierre: null });
    const evaluacion = demo.asignar(rama, plantillas[demo.plantilla]);
    demo.avanzar(evaluacion, rama);

    return { puesto: demo.puesto, plantilla: demo.plantilla, evaluacion, rama };
  });
}

function sembrada(puesto: EvaluacionDemo["puesto"], plantilla: EvaluacionDemo["plantilla"]) {
  const hallada = sembradas().find((demo) => demo.puesto === puesto && demo.plantilla === plantilla);

  if (!hallada) {
    throw new Error(`No demo evaluation of ${plantilla} on ${puesto}`);
  }

  return hallada;
}

describe("plantillasDemo", () => {
  it("builds four templates: an archived version and its active successor, another active one and a draft", () => {
    const { reactAnterior, react, node, docker } = plantillasDemo(AHORA);

    expect([reactAnterior, react, node, docker].map((plantilla) => [plantilla.datos.titulo, plantilla.datos.version, plantilla.estado])).toEqual([
      ["Fundamentos de React", "1.0", "Archivada"],
      ["Fundamentos de React", "1.1", "Activa"],
      ["API con Node.js y PostgreSQL", "1.0", "Activa"],
      ["Contenedores con Docker", "1.0", "Borrador"],
    ]);
    expect(react.datos.familiaId).toBe(reactAnterior.datos.familiaId);
  });

  it("gives the published ones their questions, adding up to 100 points approved with 60", () => {
    const { react, node } = plantillasDemo(AHORA);

    expect(react.toResumen()).toMatchObject({ modalidad: "Opción múltiple", cantidadPreguntas: 6, puntajeTotal: 100, puntajeAprobacion: 60, duracionMinutos: 30 });
    expect(node.toResumen()).toMatchObject({ modalidad: "Mixta", cantidadPreguntas: 6, puntajeTotal: 100, puntajeAprobacion: 60, duracionMinutos: 45 });
  });

  it("builds only templates the API would accept as saved", () => {
    for (const plantilla of Object.values(plantillasDemo(AHORA))) {
      expect(guardarPlantillaSchema.safeParse(plantilla.toModel()).error).toBeUndefined();
    }
  });

  it("leaves the Docker draft unfinished, so that publishing it is refused", () => {
    expect(() => plantillasDemo(AHORA).docker.publicar(AHORA)).toThrow(PlantillaIncompletaError);
  });
});

describe("evaluacionesDemo", () => {
  it("leaves one evaluation in each state of the demo", () => {
    expect(sembradas().map(({ puesto, plantilla, evaluacion }) => [puesto, plantilla, evaluacion.estado])).toEqual([
      ["Frontend Engineer", "react", "Asignada"],
      ["Backend Engineer", "node", "Corregida"],
      ["Full Stack Developer", "node", "PendienteRevision"],
      ["Full Stack Developer", "react", "Vencida"],
    ]);
  });

  it("gives the one waiting three days to be taken", () => {
    expect(sembrada("Frontend Engineer", "react").evaluacion.datos.fechaLimite).toEqual(new Date(AHORA.getTime() + 3 * DIA_MS));
  });

  it("approves the Backend one and leaves Node.js below the cut", () => {
    const { evaluacion } = sembrada("Backend Engineer", "node");

    expect(evaluacion.datos).toMatchObject({ puntajeObtenido: 70, aprobada: true });
    expect(evaluacion.puntajePorTecnologia().map((resultado) => resultado.toModel())).toEqual([
      { tecnologia: "Node.js", puntajeObtenido: 20, puntajeMaximo: 50, aprobada: false },
      { tecnologia: "PostgreSQL", puntajeObtenido: 50, puntajeMaximo: 50, aprobada: true },
    ]);
  });

  it("leaves exactly one code item to score on the one under review", () => {
    const { evaluacion, rama } = sembrada("Full Stack Developer", "node");
    const { items } = evaluacion.toCorreccion(rama, rama.recruiterUsuarioId, new Map());

    expect(items.map(({ correccion }) => correccion?.puntaje ?? null)).toEqual([20, null]);
    expect(evaluacion.puntajePorTecnologia()).toEqual([]);
  });

  it("dates nothing in the future, deadlines aside", () => {
    for (const { evaluacion } of sembradas()) {
      const { fechaAsignacion, fechaInicio, fechaEntrega, fechaVeredicto, respuestas } = evaluacion.datos;
      const momentos = [fechaAsignacion, fechaInicio, fechaEntrega, fechaVeredicto, ...respuestas.map((respuesta) => respuesta.datos.fechaRespuesta)];
      const correcciones = respuestas.map((respuesta) => respuesta.correccion?.fechaCorreccion);
      const hitos = instantesDeSusHitos(evaluacion).map(({ momento }) => momento);

      for (const momento of [...momentos, ...correcciones, ...hitos]) {
        expect((momento ?? AHORA).getTime()).toBeLessThanOrEqual(AHORA.getTime());
      }
    }
  });

  it("asks for the Hitos whose instants the seed records", () => {
    for (const { evaluacion } of sembradas()) {
      expect(evaluacion.tomarHitos().map(({ tipo, momento }) => ({ tipo, momento }))).toEqual(instantesDeSusHitos(evaluacion));
    }
  });

  it("gives each Hito of a branch a day of its own, so that the timeline keeps their order", () => {
    const dias = sembradas().flatMap(({ puesto, evaluacion }) => instantesDeSusHitos(evaluacion).map(({ momento }) => `${puesto} ${hoyArgentina(momento)}`));

    expect(new Set(dias).size).toBe(dias.length);
  });

  it("leaves the Backend branch quiet for more than the warning period, which the follow-up demo needs", () => {
    const ultimo = Math.max(...instantesDeSusHitos(sembrada("Backend Engineer", "node").evaluacion).map(({ momento }) => momento.getTime()));

    expect(AHORA.getTime() - ultimo).toBeGreaterThan(7 * DIA_MS);
  });
});
