import { vi } from "vitest";
import type { CatalogoPlantillas } from "../../src/modules/evaluaciones/domain/catalogo-plantillas.repository";
import { type EvaluacionProps, EvaluacionTecnica } from "../../src/modules/evaluaciones/domain/evaluacion-tecnica";
import type { RamaDeEvaluacion, RepositorioEvaluaciones } from "../../src/modules/evaluaciones/domain/evaluaciones.repository";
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
    evaluaciones: 0,
    ...overrides,
  });

export const PUBLICADA = new Date("2026-12-01T12:00:00Z");

/** A `CatalogoPlantillas` over the given templates, in memory; its reads and writes are `vi.fn()`s. */
export const makeCatalogoPlantillas = (plantillas: PlantillaTest[] = [], overrides: Partial<CatalogoPlantillas> = {}): CatalogoPlantillas => {
  const buscar = (id: string) => plantillas.find((plantilla) => plantilla.id === id) ?? null;
  const familiaDe = (plantilla: PlantillaTest) => plantillas.filter((otra) => otra.datos.familiaId === plantilla.datos.familiaId);

  return {
    listar: vi.fn(async () => plantillas),
    buscarPorTecnologia: vi.fn(async (tecnologias) =>
      plantillas.filter((plantilla) => plantilla.estado === "Activa" && plantilla.datos.tecnologias.some((tecnologia) => tecnologias.includes(tecnologia))),
    ),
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

export const ASIGNADA = new Date("2026-12-10T12:00:00Z");

/** A published branch, open, whose responsible Recruiter is `recruiter-1` and whose Postulante is `postulante-1`. */
export const makeRama = (overrides: Partial<RamaDeEvaluacion> = {}): RamaDeEvaluacion => ({
  id: "rama-1",
  usuarioId: "postulante-1",
  recruiterUsuarioId: "recruiter-1",
  status: "Entrevista Técnica",
  archivada: false,
  ultimoCierre: null,
  puesto: "Frontend Engineer",
  empresa: "Mercado Libre",
  postulante: "Ana Pérez",
  ...overrides,
});

/** An evaluation of `rama-1` waiting to be taken, assigned on {@link ASIGNADA}. */
export const makeEvaluacion = (overrides: Partial<EvaluacionProps> = {}) =>
  EvaluacionTecnica.hidratar({
    id: "evaluacion-1",
    ramaId: "rama-1",
    plantilla: makePlantilla({ activa: true, fechaPublicacion: PUBLICADA }),
    recruiterUsuarioId: "recruiter-1",
    fechaAsignacion: ASIGNADA,
    fechaLimite: new Date("2026-12-31T23:00:00Z"),
    fechaInicio: null,
    fechaEntrega: null,
    fechaVeredicto: null,
    estado: "Asignada",
    puntajeObtenido: null,
    puntajeMaximo: 100,
    aprobada: null,
    respuestas: [],
    ...overrides,
  });

/**
 * A `RepositorioEvaluaciones` over one branch, in memory. `agregar` hands the given templates and the branch's
 * evaluations to its callback, as the real one does under its locks, and keeps what it returns.
 */
export const makeRepositorioEvaluaciones = (
  datos: { rama?: RamaDeEvaluacion | null; plantillas?: PlantillaTest[]; evaluaciones?: EvaluacionTecnica[] } = {},
  overrides: Partial<RepositorioEvaluaciones> = {},
): RepositorioEvaluaciones => {
  const { rama = makeRama(), plantillas = [], evaluaciones = [] } = datos;
  const conRama = (evaluacion: EvaluacionTecnica) => ({ evaluacion, rama: rama as RamaDeEvaluacion });
  const buscar = (id: string) => evaluaciones.find((evaluacion) => evaluacion.id === id) ?? null;
  const esParte = (usuarioId: string) => rama !== null && (usuarioId === rama.usuarioId || usuarioId === rama.recruiterUsuarioId);

  return {
    agregar: vi.fn(async (ramaId, plantillaId, crear) => {
      const plantilla = plantillas.find((candidata) => candidata.id === plantillaId);

      if (rama?.id !== ramaId || !plantilla) {
        return null;
      }

      const nueva = crear(rama, plantilla, [...evaluaciones]);
      evaluaciones.push(nueva);

      return conRama(nueva);
    }),
    modificar: vi.fn(async (id, cambio) => {
      const evaluacion = buscar(id);

      if (!evaluacion || !rama) {
        return null;
      }

      cambio(evaluacion, rama);

      return conRama(evaluacion);
    }),
    buscarPorId: vi.fn(async (id) => {
      const evaluacion = buscar(id);

      return evaluacion ? conRama(evaluacion) : null;
    }),
    listar: vi.fn(async (usuarioId, ramaId) => (esParte(usuarioId) ? evaluaciones.filter((evaluacion) => !ramaId || evaluacion.datos.ramaId === ramaId).map(conRama) : [])),
    buscarPorRama: vi.fn(async (ramaId) => evaluaciones.filter((evaluacion) => evaluacion.datos.ramaId === ramaId)),
    // Every evaluation is a candidate: what closes each one is decided by the evaluation itself.
    buscarPorCerrar: vi.fn(async () => evaluaciones.map((evaluacion) => evaluacion.id)),
    reclamarRecordatorios: vi.fn(async () => []),
    nombresDeEvaluadores: vi.fn(
      async () =>
        new Map([
          ["recruiter-1", "Bruno Sosa"],
          ["recruiter-2", "Carla Díaz"],
        ]),
    ),
    tecnologiasDeRama: vi.fn(async (ramaId, recruiterId) => (rama !== null && rama.id === ramaId && rama.recruiterUsuarioId === recruiterId ? (["React"] as const).slice() : null)),
    ...overrides,
  };
};
