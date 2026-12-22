import type { GuardarPlantillaInput } from "@repo/models";
import { describe, expect, it } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import { makeCatalogoPlantillas, makePlantilla, PUBLICADA } from "../../../../../test/setup/evaluaciones-doubles";
import { PlantillaIncompletaError, PlantillaNoEncontradaError, TransicionPlantillaInvalidaError } from "../../domain/errors/evaluaciones.errors";
import { ActualizarPlantillaUseCase } from "./actualizar-plantilla.use-case";
import { ArchivarPlantillaUseCase } from "./archivar-plantilla.use-case";
import { CrearPlantillaUseCase } from "./crear-plantilla.use-case";
import { DerivarPlantillaUseCase } from "./derivar-plantilla.use-case";
import { DescartarPlantillaUseCase } from "./descartar-plantilla.use-case";
import { ListarPlantillasUseCase } from "./listar-plantillas.use-case";
import { PublicarPlantillaUseCase } from "./publicar-plantilla.use-case";
import { VerPlantillaUseCase } from "./ver-plantilla.use-case";

const INPUT: GuardarPlantillaInput = {
  titulo: "Backend",
  descripcion: "",
  tecnologias: ["Node.js"],
  duracionMinutos: 30,
  puntajeAprobacion: 6,
  preguntas: [
    {
      tipo: "opcion_multiple",
      enunciado: "¿Qué es el event loop?",
      puntaje: 10,
      tecnologia: "Node.js",
      opciones: [
        { texto: "Un bucle", esCorrecta: true },
        { texto: "Un hilo", esCorrecta: false },
      ],
    },
  ],
};

const activa = (overrides = {}) => makePlantilla({ activa: true, fechaPublicacion: PUBLICADA, ...overrides });

describe("CrearPlantillaUseCase", () => {
  it("stores a draft with new ids for its questions and options", async () => {
    const catalogo = makeCatalogoPlantillas();

    const creada = await new CrearPlantillaUseCase(catalogo, makeLogger()).execute(INPUT);

    expect(creada).toMatchObject({ estado: "Borrador", version: "1.0", descripcion: null, puntajeTotal: 10, modalidad: "Opción múltiple" });
    expect(creada.preguntas[0]).toMatchObject({
      id: expect.any(String),
      opciones: [
        { id: expect.any(String), texto: "Un bucle", esCorrecta: true },
        { id: expect.any(String), texto: "Un hilo", esCorrecta: false },
      ],
    });
    expect(catalogo.agregar).toHaveBeenCalledOnce();
  });
});

describe("ListarPlantillasUseCase and VerPlantillaUseCase", () => {
  it("summarises every template of the bank and reads one with its questions", async () => {
    const catalogo = makeCatalogoPlantillas([activa()]);

    const [resumen] = await new ListarPlantillasUseCase(catalogo, makeLogger()).execute();
    const detalle = await new VerPlantillaUseCase(catalogo, makeLogger()).execute("plantilla-1");

    expect(resumen).toMatchObject({ id: "plantilla-1", estado: "Activa", cantidadPreguntas: 2 });
    expect(resumen).not.toHaveProperty("preguntas");
    expect(detalle.preguntas).toHaveLength(2);
  });
});

describe("ActualizarPlantillaUseCase", () => {
  it("replaces the data of a template", async () => {
    const plantilla = makePlantilla();

    const editada = await new ActualizarPlantillaUseCase(makeCatalogoPlantillas([plantilla]), makeLogger()).execute("plantilla-1", INPUT);

    expect(editada).toMatchObject({ titulo: "Backend", cantidadPreguntas: 1 });
  });

  it("does not leave an active template inconsistent", async () => {
    const catalogo = makeCatalogoPlantillas([activa()]);

    await expect(new ActualizarPlantillaUseCase(catalogo, makeLogger()).execute("plantilla-1", { ...INPUT, preguntas: [] })).rejects.toThrow(PlantillaIncompletaError);
  });
});

describe("PublicarPlantillaUseCase", () => {
  it("archives the version that was active, in the same act", async () => {
    const anterior = activa();
    const nueva = makePlantilla({ id: "plantilla-2", version: "1.1" });
    const ajena = activa({ id: "plantilla-3", familiaId: "plantilla-3" });
    const catalogo = makeCatalogoPlantillas([anterior, nueva, ajena]);

    const publicada = await new PublicarPlantillaUseCase(catalogo, makeLogger()).execute("plantilla-2");

    expect(publicada.estado).toBe("Activa");
    expect([anterior.estado, ajena.estado]).toEqual(["Archivada", "Activa"]);
    expect(catalogo.modificar).toHaveBeenCalledOnce();
  });

  it("publishes a template with no other version active", async () => {
    const publicada = await new PublicarPlantillaUseCase(makeCatalogoPlantillas([makePlantilla()]), makeLogger()).execute("plantilla-1");

    expect(publicada.estado).toBe("Activa");
  });

  it("keeps the active version when the new one is not consistent", async () => {
    const anterior = activa();
    const nueva = makePlantilla({ id: "plantilla-2", version: "1.1", tecnologias: [] });

    await expect(new PublicarPlantillaUseCase(makeCatalogoPlantillas([anterior, nueva]), makeLogger()).execute("plantilla-2")).rejects.toThrow(PlantillaIncompletaError);
    expect(anterior.estado).toBe("Activa");
  });
});

describe("DerivarPlantillaUseCase", () => {
  it("drafts the number after the highest of the template's versions", async () => {
    const catalogo = makeCatalogoPlantillas([makePlantilla({ fechaPublicacion: PUBLICADA }), activa({ id: "plantilla-2", version: "1.1" })]);

    const nueva = await new DerivarPlantillaUseCase(catalogo, makeLogger()).execute("plantilla-1");

    expect(nueva).toMatchObject({ version: "1.2", estado: "Borrador" });
  });
});

describe("ArchivarPlantillaUseCase", () => {
  it("archives an active template", async () => {
    const archivada = await new ArchivarPlantillaUseCase(makeCatalogoPlantillas([activa()]), makeLogger()).execute("plantilla-1");

    expect(archivada.estado).toBe("Archivada");
  });
});

describe("DescartarPlantillaUseCase", () => {
  it("deletes a draft, and refuses a template that was published", async () => {
    const descartar = new DescartarPlantillaUseCase(makeCatalogoPlantillas([makePlantilla(), activa({ id: "plantilla-2", familiaId: "plantilla-2" })]), makeLogger());

    await expect(descartar.execute("plantilla-1")).resolves.toBeUndefined();
    await expect(descartar.execute("plantilla-2")).rejects.toThrow(TransicionPlantillaInvalidaError);
  });
});

describe("an unknown id", () => {
  const catalogo = makeCatalogoPlantillas();

  it.each([
    ["view", () => new VerPlantillaUseCase(catalogo, makeLogger()).execute("nada")],
    ["update", () => new ActualizarPlantillaUseCase(catalogo, makeLogger()).execute("nada", INPUT)],
    ["publish", () => new PublicarPlantillaUseCase(catalogo, makeLogger()).execute("nada")],
    ["derive", () => new DerivarPlantillaUseCase(catalogo, makeLogger()).execute("nada")],
    ["archive", () => new ArchivarPlantillaUseCase(catalogo, makeLogger()).execute("nada")],
    ["discard", () => new DescartarPlantillaUseCase(catalogo, makeLogger()).execute("nada")],
  ])("is not found to %s", async (_accion, ejecutar) => {
    await expect(ejecutar()).rejects.toThrow(PlantillaNoEncontradaError);
  });
});
