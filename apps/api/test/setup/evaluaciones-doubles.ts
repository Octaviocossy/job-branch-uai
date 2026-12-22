import { vi } from "vitest";
import type { CatalogoPlantillas } from "../../src/modules/evaluaciones/domain/catalogo-plantillas.repository";
import { type DatosPlantilla, type PlantillaProps, PlantillaTest } from "../../src/modules/evaluaciones/domain/plantilla-test";
import { OpcionRespuesta, PreguntaCodigo, PreguntaOpcionMultiple } from "../../src/modules/evaluaciones/domain/pregunta";

/** A complete multiple-choice question of 40 points: two options, the first one correct. */
export const makeOpcionMultiple = (overrides: { id?: string; puntaje?: number; opciones?: OpcionRespuesta[] } = {}) =>
  new PreguntaOpcionMultiple(
    { id: overrides.id ?? "pregunta-1", enunciado: "¿Qué hook memoiza un valor?", puntaje: overrides.puntaje ?? 40, tecnologia: "React" },
    overrides.opciones ?? [new OpcionRespuesta("opcion-1", "useMemo", true), new OpcionRespuesta("opcion-2", "useEffect", false)],
  );

/** A complete code item of 60 points that declares no technology. */
export const makeCodigo = (overrides: { id?: string; puntaje?: number; lenguaje?: string; rubrica?: string } = {}) =>
  new PreguntaCodigo({
    id: overrides.id ?? "pregunta-2",
    enunciado: "Implementá debounce",
    puntaje: overrides.puntaje ?? 60,
    tecnologia: null,
    lenguaje: overrides.lenguaje ?? "TypeScript",
    rubrica: overrides.rubrica ?? "Cancela la llamada pendiente",
    plantillaCodigo: null,
  });

/** The data of a publishable template of 100 points, approved with 60. */
export const makeDatosPlantilla = (overrides: Partial<DatosPlantilla> = {}): DatosPlantilla => ({
  titulo: "Frontend semi senior",
  descripcion: null,
  tecnologias: ["React"],
  duracionMinutos: 45,
  puntajeAprobacion: 60,
  preguntas: [makeOpcionMultiple(), makeCodigo()],
  ...overrides,
});

/** A publishable draft, version 1.0 of its own family, unless overridden. */
export const makePlantilla = (overrides: Partial<PlantillaProps> = {}) =>
  PlantillaTest.hidratar({
    ...makeDatosPlantilla(),
    id: "plantilla-1",
    familiaId: "plantilla-1",
    version: "1.0",
    activa: false,
    fechaPublicacion: null,
    ...overrides,
  });

export const PUBLICADA = new Date("2026-12-01T12:00:00Z");

/** A `CatalogoPlantillas` over the given templates, in memory; its reads and writes are `vi.fn()`s. */
export const makeCatalogoPlantillas = (plantillas: PlantillaTest[] = [], overrides: Partial<CatalogoPlantillas> = {}): CatalogoPlantillas => {
  const buscar = (id: string) => plantillas.find((plantilla) => plantilla.id === id) ?? null;
  const familiaDe = (plantilla: PlantillaTest) => plantillas.filter((otra) => otra.datos.familiaId === plantilla.datos.familiaId);

  return {
    listar: vi.fn(async () => plantillas),
    buscarPorId: vi.fn(async (id) => buscar(id)),
    agregar: vi.fn().mockResolvedValue(undefined),
    modificar: vi.fn(async (id, cambio) => {
      const plantilla = buscar(id);

      if (plantilla) {
        cambio(
          plantilla,
          familiaDe(plantilla).filter((otra) => otra !== plantilla),
        );
      }

      return plantilla;
    }),
    derivar: vi.fn(async (id, cambio) => {
      const origen = buscar(id);

      return origen ? cambio(origen, familiaDe(origen)) : null;
    }),
    descartar: vi.fn(async (id, validar) => {
      const plantilla = buscar(id);

      if (plantilla) {
        validar(plantilla);
      }

      return plantilla !== null;
    }),
    ...overrides,
  };
};
