import { randomUUID } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { makeTestDb, truncateAll } from "../../../../test/setup/db";
import { makeDatosPlantilla } from "../../../../test/setup/evaluaciones-doubles";
import { opcionesRespuesta, plantillasTest, preguntas } from "../../../database/schema/index";
import { datosDesde } from "../application/datos-plantilla";
import { PlantillaTest } from "../domain/plantilla-test";
import { OpcionRespuesta, PreguntaOpcionMultiple } from "../domain/pregunta";
import { DrizzleCatalogoPlantillas } from "./drizzle-catalogo-plantillas.repository";

const { pool, db } = makeTestDb();
const catalogo = new DrizzleCatalogoPlantillas(db);

/** Two questions and two options, saved as a request would be: with ids of their own. */
const datos = (titulo = "Backend") =>
  datosDesde({
    titulo,
    descripcion: "Node",
    tecnologias: ["Node.js"],
    duracionMinutos: 45,
    puntajeAprobacion: 60,
    preguntas: [
      {
        tipo: "opcion_multiple",
        enunciado: "¿Qué es el event loop?",
        puntaje: 40,
        tecnologia: "Node.js",
        opciones: [
          { texto: "Un bucle", esCorrecta: true },
          { texto: "Un hilo", esCorrecta: false },
        ],
      },
      { tipo: "codigo", enunciado: "Implementá un debounce", puntaje: 60, tecnologia: null, lenguaje: "TypeScript", rubrica: "Cancela la anterior", plantillaCodigo: "// acá" },
    ],
  });

/** A question whose ids are real uuids, unlike the doubles': the columns take nothing else. */
const preguntaNueva = () =>
  new PreguntaOpcionMultiple({ id: randomUUID(), enunciado: "¿Qué hook memoiza un valor?", puntaje: 40, tecnologia: null }, [
    new OpcionRespuesta(randomUUID(), "useMemo", true),
    new OpcionRespuesta(randomUUID(), "useEffect", false),
  ]);

async function agregar() {
  const plantilla = PlantillaTest.borrador(datos());
  await catalogo.agregar(plantilla);

  return plantilla;
}

const publicar = (id: string) =>
  catalogo.modificar(id, (plantilla, otras) => {
    plantilla.publicar(new Date("2026-12-22T12:00:00Z"));
    otras.find((otra) => otra.estado === "Activa")?.archivar();
  });

const derivar = (id: string) => catalogo.derivar(id, (origen, familia) => origen.clonarVersion(familia.map((version) => version.datos.version)));

const idsDePreguntas = async (plantillaId: string) =>
  (await db.select({ id: preguntas.id }).from(preguntas).where(eq(preguntas.plantillaId, plantillaId)).orderBy(asc(preguntas.orden))).map((fila) => fila.id);

beforeEach(async () => {
  await truncateAll(db);
});

afterAll(async () => {
  await truncateAll(db);
  await pool.end();
});

describe("DrizzleCatalogoPlantillas", () => {
  it("reads back what it stored, with questions and options in order", async () => {
    const plantilla = await agregar();

    expect((await catalogo.buscarPorId(plantilla.id))?.toModel()).toEqual(plantilla.toModel());
    expect((await catalogo.listar()).map((otra) => otra.toModel())).toEqual([plantilla.toModel()]);
  });

  it("finds nothing under an unknown id", async () => {
    const id = "00000000-0000-4000-8000-000000000000";

    expect(await catalogo.buscarPorId(id)).toBeNull();
    expect(await publicar(id)).toBeNull();
    expect(await derivar(id)).toBeNull();
    expect(await catalogo.descartar(id, () => {})).toBe(false);
  });

  it("never gives two derived versions the same number", async () => {
    const original = await agregar();
    await publicar(original.id);

    const derivadas = await Promise.all([derivar(original.id), derivar(original.id), derivar(original.id)]);

    expect(derivadas.map((derivada) => derivada?.datos.version).sort()).toEqual(["1.1", "1.2", "1.3"]);
  });

  it("leaves one active version, however many are published at once", async () => {
    const original = await agregar();
    await publicar(original.id);
    const segunda = await derivar(original.id);
    const tercera = await derivar(original.id);

    await Promise.all([publicar(segunda?.id ?? ""), publicar(tercera?.id ?? "")]);

    const estados = (await catalogo.listar()).map((plantilla) => plantilla.estado);
    expect(estados.filter((estado) => estado === "Activa")).toHaveLength(1);
    expect(estados.filter((estado) => estado === "Archivada")).toHaveLength(2);
  });

  it("replaces the questions on an edit and keeps their order", async () => {
    const plantilla = await agregar();
    const antes = await idsDePreguntas(plantilla.id);

    await catalogo.modificar(plantilla.id, (actual) => actual.editar(makeDatosPlantilla({ titulo: "Frontend", preguntas: [preguntaNueva(), ...datos().preguntas] })));

    const leida = (await catalogo.buscarPorId(plantilla.id))?.toModel();
    expect(leida?.titulo).toBe("Frontend");
    expect(leida?.preguntas.map((pregunta) => pregunta.enunciado)).toEqual(["¿Qué hook memoiza un valor?", "¿Qué es el event loop?", "Implementá un debounce"]);
    expect((await idsDePreguntas(plantilla.id)).filter((id) => antes.includes(id))).toEqual([]);
  });

  it("leaves the questions and their ids as they were on a change of state", async () => {
    const plantilla = await agregar();
    const antes = await idsDePreguntas(plantilla.id);

    await publicar(plantilla.id);
    await catalogo.modificar(plantilla.id, (actual) => actual.archivar());

    expect(await idsDePreguntas(plantilla.id)).toEqual(antes);
    expect((await catalogo.buscarPorId(plantilla.id))?.estado).toBe("Archivada");
  });

  it("stores nothing of a change that is refused", async () => {
    const plantilla = await agregar();

    await expect(
      catalogo.modificar(plantilla.id, (actual) => {
        actual.editar(datos("Otro"));
        throw new Error("rechazado");
      }),
    ).rejects.toThrow("rechazado");

    expect((await catalogo.buscarPorId(plantilla.id))?.toModel()).toEqual(plantilla.toModel());
  });

  it("deletes a discarded draft with its questions and options", async () => {
    const plantilla = await agregar();

    expect(await catalogo.descartar(plantilla.id, (actual) => actual.descartar())).toBe(true);

    expect(await db.select().from(plantillasTest)).toEqual([]);
    expect(await db.select().from(preguntas)).toEqual([]);
    expect(await db.select().from(opcionesRespuesta)).toEqual([]);
  });
});
