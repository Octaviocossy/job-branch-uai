import { describe, expect, it } from "vitest";
import { createFeedbackSchema, feedbackSchema, hitoEvaluativoSchema } from "./feedback.schema";

const input = {
  scoreTecnico: 3,
  scoreCultura: 5,
  fortalezas: "Buen dominio de React.",
  debilidades: "Falta experiencia en Java.",
  veredicto: "Avanza con reservas.",
  habilidadesFaltantes: ["Java", "Spring Boot"],
};

const validFeedback = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  hitoId: "3f2504e0-4f89-41d3-9a0c-0305e82c3302",
  fechaEntrevista: "2024-04-18",
  tipoEntrevista: "Entrevista Técnica",
  ...input,
};

describe("hitoEvaluativoSchema", () => {
  it("holds the two interview Hitos and no other", () => {
    expect(hitoEvaluativoSchema.options).toEqual(["RRHH", "Entrevista Técnica"]);
    expect(hitoEvaluativoSchema.safeParse("Oferta").success).toBe(false);
  });
});

describe("feedbackSchema", () => {
  it("parses a valid feedback unchanged", () => {
    expect(feedbackSchema.parse(validFeedback)).toEqual(validFeedback);
  });

  it.each(["scoreTecnico", "scoreCultura"])("rejects a %s outside the whole numbers from 1 to 5", (campo) => {
    for (const valor of [0, 6, 3.5]) {
      const result = feedbackSchema.safeParse({ ...validFeedback, [campo]: valor });

      expect(result.success, `${valor}`).toBe(false);
      expect(result.error?.issues[0]?.path).toEqual([campo]);
      expect(result.error?.issues[0]?.message).toBe("Ingresá un puntaje del 1 al 5");
    }
  });

  it.each(["fortalezas", "debilidades", "veredicto"])("rejects a blank %s", (campo) => {
    const result = feedbackSchema.safeParse({ ...validFeedback, [campo]: "   " });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual([campo]);
  });

  it("rejects a blank missing skill", () => {
    expect(feedbackSchema.safeParse({ ...validFeedback, habilidadesFaltantes: ["  "] }).success).toBe(false);
  });
});

describe("createFeedbackSchema", () => {
  it("drops what the server fills, whatever the caller sends", () => {
    expect(createFeedbackSchema.parse(validFeedback)).toEqual(input);
  });

  it("trims the texts", () => {
    expect(createFeedbackSchema.parse({ ...input, veredicto: "  Avanza.  " }).veredicto).toBe("Avanza.");
  });
});
