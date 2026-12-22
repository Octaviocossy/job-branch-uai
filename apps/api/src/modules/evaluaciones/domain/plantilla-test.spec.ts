import type { ProblemaPlantilla } from "@repo/models";
import { describe, expect, it } from "vitest";
import { makeCodigo, makeDatosPlantilla, makeOpcionMultiple, makePlantilla, PUBLICADA } from "../../../../test/setup/evaluaciones-doubles";
import { PlantillaEnUsoError, PlantillaIncompletaError, TransicionPlantillaInvalidaError } from "./errors/evaluaciones.errors";
import { PlantillaTest } from "./plantilla-test";
import { OpcionRespuesta } from "./pregunta";
import { RespuestaCandidato } from "./respuesta-candidato";

const AHORA = new Date("2026-12-22T12:00:00Z");

const borrador = (datos: Parameters<typeof makeDatosPlantilla>[0] = {}) => PlantillaTest.borrador(makeDatosPlantilla(datos));
const activa = () => makePlantilla({ activa: true, fechaPublicacion: PUBLICADA });
const archivada = () => makePlantilla({ activa: false, fechaPublicacion: PUBLICADA });

/** The problems that the action reports. */
function problemasDe(accion: () => void): ProblemaPlantilla[] {
  try {
    accion();
  } catch (error) {
    if (error instanceof PlantillaIncompletaError) {
      return error.detalle.problemas;
    }

    throw error;
  }

  return [];
}

const alPublicar = (datos: Parameters<typeof makeDatosPlantilla>[0]) => problemasDe(() => borrador(datos).publicar(AHORA));

describe("PlantillaTest.borrador", () => {
  it("starts as version 1.0 of its own family", () => {
    const plantilla = borrador();

    expect(plantilla.estado).toBe("Borrador");
    expect(plantilla.datos).toMatchObject({ version: "1.0", familiaId: plantilla.id, activa: false, fechaPublicacion: null });
  });
});

describe("estado", () => {
  it("is Borrador while unpublished, Activa while active and Archivada once published and no longer active", () => {
    expect([makePlantilla(), activa(), archivada()].map((plantilla) => plantilla.estado)).toEqual(["Borrador", "Activa", "Archivada"]);
  });
});

describe("modalidad and puntaje", () => {
  it.each([
    ["Mixta", [makeOpcionMultiple(), makeCodigo()]],
    ["Opción múltiple", [makeOpcionMultiple()]],
    ["Código", [makeCodigo()]],
    [null, []],
  ] as const)("is %s by the mix of its questions", (modalidad, preguntas) => {
    expect(borrador({ preguntas }).modalidad).toBe(modalidad);
  });

  it("adds up its questions' scores", () => {
    expect(borrador().toResumen()).toMatchObject({ puntajeTotal: 100, cantidadPreguntas: 2 });
  });
});

describe("publicar", () => {
  it("activates a consistent draft and dates its publication", () => {
    const plantilla = borrador();

    plantilla.publicar(AHORA);

    expect(plantilla.estado).toBe("Activa");
    expect(plantilla.toModel().fechaPublicacion).toBe(AHORA.toISOString());
  });

  it("accepts a cut equal to the total", () => {
    expect(alPublicar({ puntajeAprobacion: 100 })).toEqual([]);
  });

  it("needs at least one technology", () => {
    expect(alPublicar({ tecnologias: [] })).toEqual([{ campo: "tecnologias", mensaje: "Elegí al menos una tecnología" }]);
  });

  it("needs at least one question, without which no cut fits", () => {
    expect(alPublicar({ preguntas: [] })).toEqual([
      { campo: "preguntas", mensaje: "Agregá al menos una pregunta" },
      { campo: "puntajeAprobacion", mensaje: "El puntaje de aprobación no puede superar los 0 puntos de la plantilla" },
    ]);
  });

  it("refuses a cut above the total", () => {
    expect(alPublicar({ puntajeAprobacion: 101 })).toEqual([{ campo: "puntajeAprobacion", mensaje: "El puntaje de aprobación no puede superar los 100 puntos de la plantilla" }]);
  });

  it.each([
    ["a single option", [new OpcionRespuesta("a", "A", true)], ["Necesita al menos dos opciones"]],
    ["no correct option", [new OpcionRespuesta("a", "A", false), new OpcionRespuesta("b", "B", false)], ["Marcá exactamente una opción correcta"]],
    ["two correct options", [new OpcionRespuesta("a", "A", true), new OpcionRespuesta("b", "B", true)], ["Marcá exactamente una opción correcta"]],
    ["no option", [], ["Necesita al menos dos opciones", "Marcá exactamente una opción correcta"]],
  ])("refuses a multiple-choice question with %s", (_caso, opciones, mensajes) => {
    expect(alPublicar({ preguntas: [makeCodigo(), makeOpcionMultiple({ opciones })] })).toEqual(mensajes.map((mensaje) => ({ campo: "preguntas.1", mensaje })));
  });

  it.each([
    [{ lenguaje: "" }, "Indicá el lenguaje"],
    [{ rubrica: "" }, "Escribí la rúbrica"],
  ])("refuses a code item with %o", (falta, mensaje) => {
    expect(alPublicar({ preguntas: [makeCodigo({ ...falta, puntaje: 100 })] })).toEqual([{ campo: "preguntas.0", mensaje }]);
  });

  it("reports everything to fix at once, and stays a draft", () => {
    const plantilla = borrador({ tecnologias: [], puntajeAprobacion: 200, preguntas: [makeOpcionMultiple({ opciones: [] }), makeCodigo({ rubrica: "" })] });

    expect(problemasDe(() => plantilla.publicar(AHORA)).map((problema) => problema.campo)).toEqual([
      "tecnologias",
      "puntajeAprobacion",
      "preguntas.0",
      "preguntas.0",
      "preguntas.1",
    ]);
    expect(plantilla.estado).toBe("Borrador");
  });
});

describe("editar", () => {
  it("accepts on a draft what publication would refuse", () => {
    const plantilla = borrador();

    plantilla.editar(makeDatosPlantilla({ titulo: "Otro", tecnologias: [], preguntas: [] }));

    expect(plantilla.datos).toMatchObject({ titulo: "Otro", preguntas: [] });
  });

  it("changes an Activa that stays consistent", () => {
    const plantilla = activa();

    plantilla.editar(makeDatosPlantilla({ titulo: "Otro" }));

    expect(plantilla.datos.titulo).toBe("Otro");
    expect(plantilla.estado).toBe("Activa");
  });

  it("refuses to leave an Activa inconsistent, and changes nothing", () => {
    const plantilla = activa();
    const antes = plantilla.toModel();

    expect(problemasDe(() => plantilla.editar(makeDatosPlantilla({ titulo: "Otro", preguntas: [makeOpcionMultiple()] })))).toEqual([
      { campo: "puntajeAprobacion", mensaje: "El puntaje de aprobación no puede superar los 40 puntos de la plantilla" },
    ]);
    expect(plantilla.toModel()).toEqual(antes);
  });
});

describe("a template already assigned", () => {
  const asignada = () => makePlantilla({ activa: true, fechaPublicacion: PUBLICADA, evaluaciones: 2 });

  it("refuses to be edited, and changes nothing (PLANTILLA_EN_USO)", () => {
    const plantilla = asignada();
    const antes = plantilla.toModel();

    expect(() => plantilla.editar(makeDatosPlantilla({ titulo: "Otro" }))).toThrow(PlantillaEnUsoError);
    expect(plantilla.toModel()).toEqual(antes);
  });

  it("derives a new version that nothing was assigned from, and can be edited", () => {
    const nueva = asignada().clonarVersion(["1.0"]);

    nueva.editar(makeDatosPlantilla({ titulo: "Otro" }));

    expect(nueva.toResumen()).toMatchObject({ titulo: "Otro", evaluaciones: 0 });
  });

  it("can still be archived", () => {
    const plantilla = asignada();

    plantilla.archivar();

    expect(plantilla.toResumen()).toMatchObject({ estado: "Archivada", evaluaciones: 2 });
  });
});

describe("archivar", () => {
  it("takes an Activa out of use", () => {
    const plantilla = activa();

    plantilla.archivar();

    expect(plantilla.estado).toBe("Archivada");
  });
});

describe("clonarVersion", () => {
  it.each([
    ["1.0", ["1.0"], "1.1"],
    ["1.0", ["1.0", "1.1"], "1.2"],
    ["1.9", ["1.0", "1.9"], "1.10"],
    ["1.0", ["1.10", "1.9", "1.0"], "1.11"],
  ])("numbers what derives from %s among %o as %s", (version, versiones, siguiente) => {
    const origen = makePlantilla({ version, activa: true, fechaPublicacion: PUBLICADA });

    expect(origen.clonarVersion(versiones).datos.version).toBe(siguiente);
  });

  it.each([
    ["an Activa", activa],
    ["an Archivada", archivada],
  ])("drafts a new version of %s with its own ids, leaving the original as it was", (_caso, crear) => {
    const origen = crear();
    const antes = origen.toModel();

    const nueva = origen.clonarVersion(["1.0"]);

    expect(origen.toModel()).toEqual(antes);
    expect(nueva.estado).toBe("Borrador");
    expect(nueva.datos).toMatchObject({ familiaId: origen.datos.familiaId, version: "1.1", activa: false, fechaPublicacion: null });
    expect(nueva.id).not.toBe(origen.id);

    const ids = (plantilla: PlantillaTest) =>
      plantilla.toModel().preguntas.flatMap((pregunta) => [pregunta.id, ...(pregunta.tipo === "opcion_multiple" ? pregunta.opciones.map((opcion) => opcion.id) : [])]);
    const sinIds = (plantilla: PlantillaTest) => JSON.parse(JSON.stringify(plantilla.toModel().preguntas, (clave, valor) => (clave === "id" ? undefined : valor)));

    expect(ids(nueva)).toHaveLength(ids(origen).length);
    expect(ids(nueva).filter((id) => ids(origen).includes(id))).toEqual([]);
    expect(sinIds(nueva)).toEqual(sinIds(origen));
  });
});

describe("forbidden transitions", () => {
  it.each([
    ["publicar", "Activa", () => activa().publicar(AHORA)],
    ["publicar", "Archivada", () => archivada().publicar(AHORA)],
    ["editar", "Archivada", () => archivada().editar(makeDatosPlantilla())],
    ["archivar", "Borrador", () => makePlantilla().archivar()],
    ["archivar", "Archivada", () => archivada().archivar()],
    ["derivar", "Borrador", () => makePlantilla().clonarVersion([])],
    ["descartar", "Activa", () => activa().descartar()],
    ["descartar", "Archivada", () => archivada().descartar()],
  ])("cannot %s a template in state %s", (accion, estado, intentar) => {
    expect(intentar).toThrow(TransicionPlantillaInvalidaError);
    expect(intentar).toThrow(`No se puede ${accion} una plantilla en estado ${estado}`);
  });

  it("lets a draft be discarded", () => {
    expect(() => makePlantilla().descartar()).not.toThrow();
  });
});

describe("Pregunta.corregir", () => {
  const respuesta = (contenido: string) => new RespuestaCandidato({ id: "r1", preguntaId: "p1", contenido, fechaRespuesta: AHORA, puntajeAsignado: null, requiereRevision: false });

  it.each([
    ["the correct option", respuesta("opcion-1"), 40],
    ["a wrong one", respuesta("opcion-2"), 0],
    ["no answer", null, 0],
  ])("scores a multiple-choice question with %s", (_caso, elegida, puntaje) => {
    expect(makeOpcionMultiple().corregir(elegida)).toBe(puntaje);
  });

  it.each([
    ["no answer", null, 0],
    ["only spaces", respuesta("  \n\t "), 0],
    ["code, which only a person can score", respuesta("const x = 1;"), null],
  ])("scores a code item with %s", (_caso, escrita, puntaje) => {
    expect(makeCodigo().corregir(escrita)).toBe(puntaje);
  });

  it("asks for review only of what a person has to score", () => {
    const escrita = respuesta("const x = 1;");

    escrita.asignarPuntaje(null);
    expect(escrita).toMatchObject({ puntajeAsignado: null, requiereRevision: true });

    escrita.asignarPuntaje(30);
    expect(escrita).toMatchObject({ puntajeAsignado: 30, requiereRevision: false });
  });
});

describe("Pregunta.toIntento", () => {
  it("carries neither which option is correct nor the rubric (invariant 31)", () => {
    const leidas = JSON.stringify([makeOpcionMultiple().toIntento("opcion-2"), makeCodigo().toIntento(null)]);

    expect(leidas).not.toContain("esCorrecta");
    expect(leidas).not.toContain("rubrica");
    expect(leidas).not.toContain("Cancela la llamada pendiente");
  });
});
