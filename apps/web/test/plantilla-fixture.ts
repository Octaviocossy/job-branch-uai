import type { PlantillaResumen, PlantillaTest } from "@/models";

export function plantillaResumen(overrides: Partial<PlantillaResumen> = {}): PlantillaResumen {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    titulo: "React avanzado",
    version: "1.0",
    estado: "Activa",
    modalidad: "Mixta",
    tecnologias: ["React", "TypeScript"],
    duracionMinutos: 45,
    puntajeAprobacion: 12,
    puntajeTotal: 20,
    cantidadPreguntas: 2,
    evaluaciones: 0,
    ...overrides,
  };
}

/** An active template with one question of each kind. */
export function plantillaTest(overrides: Partial<PlantillaTest> = {}): PlantillaTest {
  return {
    ...plantillaResumen(),
    descripcion: "Hooks y tipos",
    fechaPublicacion: "2026-12-20T12:00:00.000Z",
    preguntas: [
      {
        tipo: "opcion_multiple",
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        enunciado: "¿Qué hook memoriza un valor?",
        puntaje: 5,
        tecnologia: "React",
        opciones: [
          { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", texto: "useMemo", esCorrecta: true },
          { id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", texto: "useRef", esCorrecta: false },
        ],
      },
      {
        tipo: "codigo",
        id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        enunciado: "Tipá un reducer",
        puntaje: 15,
        tecnologia: "TypeScript",
        lenguaje: "TypeScript",
        rubrica: "Usa una unión discriminada",
        plantillaCodigo: null,
      },
    ],
    ...overrides,
  };
}
