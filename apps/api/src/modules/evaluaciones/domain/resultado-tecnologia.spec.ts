import { describe, expect, it } from "vitest";
import { makeCorregida, PROTOTIPO_16_14 } from "../../../../test/setup/evaluaciones-doubles";
import { ResultadoTecnologia } from "./resultado-tecnologia";

const evaluar = (puntajeObtenido: number, puntajeMaximo: number, puntajeAprobacion = 60, puntajeTotal = 100) =>
  ResultadoTecnologia.evaluar({ tecnologia: "React", puntajeObtenido, puntajeMaximo }, { puntajeAprobacion, puntajeTotal });

describe("ResultadoTecnologia", () => {
  it.each([
    [3, 5, true],
    [12, 20, true],
    [11, 20, false],
    [14, 25, false],
    [0, 10, false],
  ])("with %i of %i against a cut of 60 of 100 is approved: %s", (obtenido, maximo, aprobada) => {
    expect(evaluar(obtenido, maximo).aprobada).toBe(aprobada);
  });

  it.each([
    [7, 9, true],
    [14, 18, true],
    [6, 8, false],
    [69, 89, false],
  ])("with %i of %i against a cut of 70 of 90, which divides unevenly, is approved: %s", (obtenido, maximo, aprobada) => {
    expect(evaluar(obtenido, maximo, 70, 90).aprobada).toBe(aprobada);
  });

  it.each([
    [2, 3, 66],
    [14, 25, 56],
    [10, 10, 100],
    [0, 7, 0],
  ])("reads %i of %i as %i percent, rounded down", (obtenido, maximo, porcentaje) => {
    expect(evaluar(obtenido, maximo).porcentaje()).toBe(porcentaje);
  });
});

describe("puntajePorTecnologia", () => {
  const resultados = (...argumentos: Parameters<typeof makeCorregida>) =>
    makeCorregida(...argumentos)
      .puntajePorTecnologia()
      .map((resultado) => resultado.toModel());

  it("breaks down the 63 of 100 of prototype 16.14, sorted by name, with two gaps", () => {
    expect(resultados(PROTOTIPO_16_14)).toEqual([
      { tecnologia: "GraphQL", puntajeObtenido: 12, puntajeMaximo: 20, aprobada: true },
      { tecnologia: "Node.js", puntajeObtenido: 14, puntajeMaximo: 25, aprobada: false },
      { tecnologia: "PostgreSQL", puntajeObtenido: 9, puntajeMaximo: 25, aprobada: false },
      { tecnologia: "React", puntajeObtenido: 18, puntajeMaximo: 20, aprobada: true },
      { tecnologia: "TypeScript", puntajeObtenido: 10, puntajeMaximo: 10, aprobada: true },
    ]);
  });

  it("adds up every question of a technology, the blank ones too", () => {
    expect(
      resultados([
        { tecnologia: "React", puntaje: 30, obtenido: 30 },
        { tecnologia: "React", puntaje: 30, obtenido: null },
      ]),
    ).toEqual([{ tecnologia: "React", puntajeObtenido: 30, puntajeMaximo: 60, aprobada: false }]);
  });

  it("gives zero, not approved, to a technology with every question blank", () => {
    expect(
      resultados([
        { tecnologia: "React", puntaje: 70, obtenido: 70 },
        { tecnologia: "Go", puntaje: 30, obtenido: null },
      ]),
    ).toEqual([
      { tecnologia: "Go", puntajeObtenido: 0, puntajeMaximo: 30, aprobada: false },
      { tecnologia: "React", puntajeObtenido: 70, puntajeMaximo: 70, aprobada: true },
    ]);
  });

  it("counts a question without a technology toward the overall score only, cut included", () => {
    const puntos = [
      { tecnologia: "React" as const, puntaje: 10, obtenido: 7 },
      { tecnologia: null, puntaje: 90, obtenido: 90 },
    ];

    expect(makeCorregida(puntos, { puntajeAprobacion: 80 }).datos).toMatchObject({ puntajeObtenido: 97, puntajeMaximo: 100 });
    // 80 of the template's 100 asks for 8 of React's 10.
    expect(resultados(puntos, { puntajeAprobacion: 80 })).toEqual([{ tecnologia: "React", puntajeObtenido: 7, puntajeMaximo: 10, aprobada: false }]);
  });

  it("is empty when no question declares a technology", () => {
    expect(resultados([{ tecnologia: null, puntaje: 10, obtenido: 10 }])).toEqual([]);
  });

  it.each(["PendienteRevision", "Archivada"] as const)("is empty without a verdict (%s)", (estado) => {
    expect(resultados(PROTOTIPO_16_14, { estado, fechaVeredicto: null, puntajeObtenido: null, aprobada: null })).toEqual([]);
  });

  it("stays when the evaluation is archived after its verdict", () => {
    expect(resultados(PROTOTIPO_16_14, { estado: "Archivada" })).toHaveLength(5);
  });
});
