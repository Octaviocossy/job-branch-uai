import { describe, expect, it } from "vitest";
import {
  applicationStatusSchema,
  createHitoSchema,
  ESTADO_DE_HITO,
  hitoDeEvaluacionSchema,
  hitoSchema,
  hitoTipoRegistrableSchema,
  hitoTipoSchema,
  PIPELINE_STAGES,
  TERMINAL_STATUSES,
} from "./hito.schema";

const validHito = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  ramaId: "3f2504e0-4f89-41d3-9a0c-0305e82c3302",
  tipo: "Postulación",
  date: "2024-04-28",
  status: "Enviado",
  registradoEn: "2024-04-28T12:00:00.000Z",
  emisor: { usuarioId: "3f2504e0-4f89-41d3-9a0c-0305e82c3303", nombre: "Ana Pérez" },
  tieneFeedback: false,
};

describe("applicationStatusSchema", () => {
  it("accepts every documented pipeline status", () => {
    for (const status of ["Enviado", "Entrevista Técnica", "RRHH", "Oferta", "Rechazado"]) {
      expect(applicationStatusSchema.safeParse(status).success).toBe(true);
    }
  });

  it("rejects an unknown status", () => {
    expect(applicationStatusSchema.safeParse("EnEspera").success).toBe(false);
  });

  it("has no status for an archived process: archiving is a flag", () => {
    expect(applicationStatusSchema.safeParse("Archivado").success).toBe(false);
  });
});

describe("PIPELINE_STAGES", () => {
  it("lists every status in board order", () => {
    expect(PIPELINE_STAGES).toEqual(["Enviado", "RRHH", "Entrevista Técnica", "Oferta", "Rechazado"]);
  });
});

describe("TERMINAL_STATUSES", () => {
  it("ends a process with an offer or a rejection", () => {
    expect(TERMINAL_STATUSES).toEqual(["Oferta", "Rechazado"]);
  });
});

describe("hitoTipoSchema", () => {
  it("lets a person record four of its types", () => {
    expect(hitoTipoRegistrableSchema.options).toEqual(["RRHH", "Entrevista Técnica", "Oferta", "Candidato Rechazado"]);
    expect(hitoTipoSchema.options).toEqual(expect.arrayContaining(hitoTipoRegistrableSchema.options));
  });

  it("has four types that only an evaluation records", () => {
    expect(hitoDeEvaluacionSchema.options).toEqual(["Evaluación asignada", "Evaluación entregada", "Evaluación corregida", "Evaluación vencida"]);
    for (const tipo of hitoDeEvaluacionSchema.options) {
      expect(hitoTipoSchema.safeParse(tipo).success).toBe(true);
      expect(hitoTipoRegistrableSchema.safeParse(tipo).success).toBe(false);
    }
  });

  it("moves the Application to the status of the recorded type", () => {
    expect(ESTADO_DE_HITO).toEqual({ RRHH: "RRHH", "Entrevista Técnica": "Entrevista Técnica", Oferta: "Oferta", "Candidato Rechazado": "Rechazado" });
  });
});

describe("hitoSchema", () => {
  it("parses a minimal valid hito", () => {
    expect(hitoSchema.parse(validHito)).toEqual(validHito);
  });

  it("parses a hito with every optional field set", () => {
    const full = {
      ...validHito,
      observaciones: "Sin respuesta aún",
      daysInStage: 4,
      fechaRecordatorioFollowUp: "2024-05-05",
    };

    expect(hitoSchema.parse(full)).toEqual(full);
  });

  it("parses a hito the application recorded itself", () => {
    const delSistema = { ...validHito, tipo: "Asignación de responsable", emisor: { usuarioId: null, nombre: "SYSTEM" } };

    expect(hitoSchema.parse(delSistema)).toEqual(delSistema);
  });

  it.each([
    ["ramaId", "not-a-uuid"],
    ["status", "Pendiente"],
    ["tipo", "entrevista"],
    ["registradoEn", "2024-04-28"],
    ["daysInStage", -1],
  ])("rejects a bad %s", (field, value) => {
    const result = hitoSchema.safeParse({ ...validHito, [field]: value });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toContain(field);
    }
  });

  it.each(["tipo", "registradoEn", "emisor", "tieneFeedback"])("requires %s", (field) => {
    expect(hitoSchema.safeParse({ ...validHito, [field]: undefined }).success).toBe(false);
  });
});

describe("createHitoSchema", () => {
  const registro = { tipo: "RRHH", date: "2024-05-05" };

  it("takes the type and the date, and drops what the API decides", () => {
    const result = createHitoSchema.parse({ ...registro, status: "Oferta", registradoEn: validHito.registradoEn, emisor: validHito.emisor });

    expect(result).toEqual(registro);
  });

  it("trims the observations", () => {
    expect(createHitoSchema.parse({ ...registro, observaciones: "  Llamada  " })).toEqual({ ...registro, observaciones: "Llamada" });
  });

  it.each(["Postulación", "Archivo", "Asignación de responsable", "Reactivación", "Evaluación asignada"])("refuses %s as input", (tipo) => {
    expect(createHitoSchema.safeParse({ ...registro, tipo }).success).toBe(false);
  });

  it.each([undefined, "", "   "])("refuses a rejection with the observations %o", (observaciones) => {
    const result = createHitoSchema.safeParse({ ...registro, tipo: "Candidato Rechazado", observaciones });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["observaciones"]);
    }
  });

  it("accepts a rejection that says why", () => {
    expect(createHitoSchema.safeParse({ ...registro, tipo: "Candidato Rechazado", observaciones: "Falta experiencia" }).success).toBe(true);
  });

  it("asks for a valid date", () => {
    const result = createHitoSchema.safeParse({ ...registro, date: "" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Ingresá una fecha válida");
    }
  });
});
