import { describe, expect, it } from "vitest";
import { guardarPlantillaSchema, MAX_OPCIONES_PREGUNTA, MAX_PREGUNTAS_PLANTILLA, plantillaResumenSchema, plantillaTestSchema, problemaPlantillaSchema } from "./plantilla.schema";

const opcionMultiple = {
  tipo: "opcion_multiple",
  enunciado: "¿Qué hook memoiza un valor?",
  puntaje: 40,
  tecnologia: "React",
  opciones: [
    { texto: "useMemo", esCorrecta: true },
    { texto: "useEffect", esCorrecta: false },
  ],
};

const codigo = {
  tipo: "codigo",
  enunciado: "Implementá debounce",
  puntaje: 60,
  tecnologia: null,
  lenguaje: "TypeScript",
  rubrica: "Cancela la llamada pendiente",
  plantillaCodigo: null,
};

const completa = {
  titulo: "Frontend semi senior",
  descripcion: "React y TypeScript",
  tecnologias: ["TypeScript", "React"],
  duracionMinutos: 45,
  puntajeAprobacion: 60,
  preguntas: [opcionMultiple, codigo],
};

const errores = (entrada: unknown) => guardarPlantillaSchema.safeParse(entrada).error?.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) ?? [];

describe("guardarPlantillaSchema", () => {
  it("accepts both kinds of question, with its technologies sorted", () => {
    expect(guardarPlantillaSchema.parse(completa)).toEqual({ ...completa, tecnologias: ["React", "TypeScript"] });
  });

  it("accepts a draft with no technology and no question", () => {
    expect(errores({ ...completa, descripcion: null, tecnologias: [], preguntas: [] })).toEqual([]);
  });

  it("accepts the questions a draft has not finished: no option, no language and no rubric", () => {
    const preguntas = [
      { ...opcionMultiple, opciones: [] },
      { ...codigo, lenguaje: "", rubrica: "" },
    ];

    expect(errores({ ...completa, preguntas })).toEqual([]);
  });

  it("refuses a question with a technology outside the template's, at its path", () => {
    expect(errores({ ...completa, preguntas: [codigo, { ...opcionMultiple, tecnologia: "Java" }] })).toEqual([
      { path: "preguntas.1.tecnologia", message: "Elegí una de las tecnologías de la plantilla" },
    ]);
  });

  it("trims the title and refuses an empty one", () => {
    expect(guardarPlantillaSchema.parse({ ...completa, titulo: "  SQL  " }).titulo).toBe("SQL");
    expect(errores({ ...completa, titulo: "   " })).toEqual([{ path: "titulo", message: "Ingresá un título" }]);
  });

  it.each([
    ["titulo", "a".repeat(201)],
    ["descripcion", "a".repeat(2001)],
    ["tecnologias", ["SQL"]],
    ["duracionMinutos", 0],
    ["duracionMinutos", 481],
    ["duracionMinutos", 1.5],
    ["puntajeAprobacion", 0],
    ["puntajeAprobacion", 50_001],
    ["preguntas", Array.from({ length: MAX_PREGUNTAS_PLANTILLA + 1 }, () => codigo)],
  ])("refuses an out-of-range %s", (campo, valor) => {
    expect(guardarPlantillaSchema.safeParse({ ...completa, [campo]: valor }).success).toBe(false);
  });

  it.each([
    ["a blank statement", { ...codigo, enunciado: " " }],
    ["a score of zero", { ...codigo, puntaje: 0 }],
    ["a score over 1000", { ...codigo, puntaje: 1001 }],
    ["a blank option", { ...opcionMultiple, opciones: [{ texto: "", esCorrecta: true }] }],
    ["one option too many", { ...opcionMultiple, opciones: Array.from({ length: MAX_OPCIONES_PREGUNTA + 1 }, () => ({ texto: "a", esCorrecta: false })) }],
    ["an unknown type", { ...codigo, tipo: "abierta" }],
  ])("refuses %s", (_caso, pregunta) => {
    expect(guardarPlantillaSchema.safeParse({ ...completa, preguntas: [pregunta] }).success).toBe(false);
  });
});

describe("plantillaTestSchema", () => {
  const resumen = {
    id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
    titulo: "Frontend semi senior",
    version: "1.0",
    estado: "Borrador",
    modalidad: null,
    tecnologias: [],
    duracionMinutos: 45,
    puntajeAprobacion: 60,
    puntajeTotal: 0,
    cantidadPreguntas: 0,
    evaluaciones: 0,
  };

  it("adds the description, the publication date and the questions, each with its ids, to the summary", () => {
    const plantilla = {
      ...resumen,
      descripcion: null,
      fechaPublicacion: null,
      preguntas: [
        {
          ...opcionMultiple,
          id: "3f2504e0-4f89-41d3-9a0c-0305e82c3302",
          opciones: [{ id: "3f2504e0-4f89-41d3-9a0c-0305e82c3303", texto: "useMemo", esCorrecta: true }],
        },
      ],
    };

    expect(plantillaTestSchema.parse(plantilla)).toEqual(plantilla);
    expect(plantillaResumenSchema.parse(plantilla)).toEqual(resumen);
    expect(plantillaTestSchema.safeParse({ ...plantilla, preguntas: [opcionMultiple] }).success).toBe(false);
  });

  it("says how many evaluations were assigned from it, never fewer than none", () => {
    expect(plantillaResumenSchema.parse({ ...resumen, evaluaciones: 3 }).evaluaciones).toBe(3);
    expect(plantillaResumenSchema.safeParse({ ...resumen, evaluaciones: -1 }).success).toBe(false);
    expect(plantillaResumenSchema.safeParse({ ...resumen, evaluaciones: undefined }).success).toBe(false);
  });

  it("refuses an unknown state or mix", () => {
    expect(plantillaResumenSchema.safeParse({ ...resumen, estado: "Publicada" }).success).toBe(false);
    expect(plantillaResumenSchema.safeParse({ ...resumen, modalidad: "Remoto" }).success).toBe(false);
  });
});

describe("problemaPlantillaSchema", () => {
  it("is a field and what is wrong with it", () => {
    const problema = { campo: "preguntas.0", mensaje: "Escribí la rúbrica" };

    expect(problemaPlantillaSchema.parse(problema)).toEqual(problema);
    expect(problemaPlantillaSchema.safeParse({ campo: "preguntas.0" }).success).toBe(false);
    expect(problemaPlantillaSchema.safeParse({ mensaje: "Escribí la rúbrica" }).success).toBe(false);
  });
});
