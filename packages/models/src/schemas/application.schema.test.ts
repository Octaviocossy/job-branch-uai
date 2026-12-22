import { describe, expect, it } from "vitest";
import {
  applicationSchema,
  archiveApplicationSchema,
  branchSummariesSchema,
  cloneApplicationSchema,
  createApplicationSchema,
  estadoInicialSchema,
  linkedinUrlSchema,
  parteSchema,
  reassignBranchSchema,
  recruiterResponsableSchema,
  recruiterSchema,
} from "./application.schema";

const validApplication = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  vacanteId: "3f2504e0-4f89-41d3-9a0c-0305e82c3306",
  company: "Mercado Libre",
  role: "Senior Frontend Engineer",
  status: "Entrevista Técnica",
  cvVersion: "v2.1 — React + TypeScript",
  cvVersionId: "3f2504e0-4f89-41d3-9a0c-0305e82c3304",
  appliedDate: "2024-04-28",
  lastUpdated: "2024-05-04",
  postulante: { usuarioId: "3f2504e0-4f89-41d3-9a0c-0305e82c3303", nombre: "Ana Pérez", email: "ana@example.com" },
  responsable: null,
  puedeGestionar: true,
  techStack: ["React", "TypeScript"],
  timeline: [
    {
      id: "3f2504e0-4f89-41d3-9a0c-0305e82c3302",
      ramaId: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
      tipo: "Postulación",
      date: "2024-04-28",
      status: "Enviado",
      registradoEn: "2024-04-28T12:00:00.000Z",
      emisor: { usuarioId: "3f2504e0-4f89-41d3-9a0c-0305e82c3303", nombre: "Ana Pérez" },
      tieneFeedback: false,
    },
  ],
};

describe("recruiterSchema", () => {
  it("parses a recruiter with only the required name", () => {
    expect(recruiterSchema.parse({ name: "Laura García" })).toEqual({ name: "Laura García" });
  });

  it("rejects an empty name", () => {
    expect(recruiterSchema.safeParse({ name: "" }).success).toBe(false);
  });

  it("rejects an invalid recruiter email", () => {
    const result = recruiterSchema.safeParse({ name: "Laura García", email: "not-an-email" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toContain("email");
    }
  });
});

describe("applicationSchema", () => {
  it("parses a valid application unchanged", () => {
    expect(applicationSchema.parse(validApplication)).toEqual(validApplication);
  });

  it("parses an application with recruiter and every optional field set", () => {
    const full = {
      ...validApplication,
      recruiter: { name: "Laura García", linkedin: "linkedin.com/in/lauragarcia", email: "l.garcia@meli.com" },
      notes: "Pasé el primer filtro de RRHH.",
      salary: "USD 4.000–5.500",
      location: "Buenos Aires (Híbrido)",
      source: "LinkedIn",
      archived: false,
    };

    expect(applicationSchema.parse(full)).toEqual(full);
  });

  it("names its CvVersion by id too, and may carry its cover letter", () => {
    expect(applicationSchema.parse({ ...validApplication, cartaPresentacion: "Hola" }).cartaPresentacion).toBe("Hola");
    expect(applicationSchema.safeParse({ ...validApplication, cvVersionId: "v2.1" }).success).toBe(false);
  });

  it("rejects an invalid status", () => {
    const result = applicationSchema.safeParse({ ...validApplication, status: "En Pausa" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toContain("status");
    }
  });

  it("rejects an empty techStack entry array holding a non-string", () => {
    const result = applicationSchema.safeParse({ ...validApplication, techStack: [42] });

    expect(result.success).toBe(false);
  });

  it("rejects a timeline entry with an invalid hito", () => {
    const result = applicationSchema.safeParse({
      ...validApplication,
      timeline: [{ ...validApplication.timeline[0], status: "Invalido" }],
    });

    expect(result.success).toBe(false);
  });
});

describe("parteSchema", () => {
  it("drops everything but the id, the name and the email", () => {
    const parsed = parteSchema.parse({ ...validApplication.postulante, passwordHash: "secret" });

    expect(parsed).toEqual(validApplication.postulante);
  });
});

describe("linkedinUrlSchema", () => {
  it.each(["https://www.linkedin.com/in/x", "https://ar.linkedin.com/in/x", "https://linkedin.com/in/x"])("accepts %s", (url) => {
    expect(linkedinUrlSchema.parse(url)).toBe(url);
  });

  it.each([
    "http://www.linkedin.com/in/x",
    "https://linkedin.com.evil.test/x",
    "https://evil.test/linkedin.com",
    "https://evillinkedin.com/in/x",
    "https://linkedin.com@evil.test/x",
    "javascript:alert(1)",
    "linkedin.com/in/x",
  ])("refuses %s", (url) => {
    expect(linkedinUrlSchema.safeParse(url).success).toBe(false);
  });

  it("writes an address without its slashes as an absolute one", () => {
    expect(linkedinUrlSchema.parse("https:linkedin.com/in/x")).toBe("https://linkedin.com/in/x");
  });
});

describe("recruiterResponsableSchema", () => {
  const parte = validApplication.postulante;

  it("takes the account with or without its LinkedIn", () => {
    expect(recruiterResponsableSchema.parse(parte)).toEqual(parte);
    expect(recruiterResponsableSchema.parse({ ...parte, linkedin: "https://www.linkedin.com/in/x" })).toEqual({ ...parte, linkedin: "https://www.linkedin.com/in/x" });
  });

  it("refuses a LinkedIn that is not one", () => {
    expect(recruiterResponsableSchema.safeParse({ ...parte, linkedin: "https://evil.test/x" }).success).toBe(false);
  });
});

describe("branchSummariesSchema", () => {
  const { id, company, role, status, appliedDate, lastUpdated, postulante, responsable } = validApplication;
  const summary = { id, company, role, status, appliedDate, lastUpdated, postulante, responsable, archived: false };

  it("carries no note, salary, text or timeline", () => {
    const parsed = branchSummariesSchema.parse({ items: [{ ...summary, notes: "Privada", salary: "USD 1", timeline: validApplication.timeline }] });

    expect(parsed).toEqual({ items: [summary] });
  });

  it("requires the archived mark", () => {
    const { archived: _archived, ...sinMarca } = summary;

    expect(branchSummariesSchema.safeParse({ items: [sinMarca] }).success).toBe(false);
  });
});

describe("reassignBranchSchema", () => {
  it("takes the new Recruiter by id", () => {
    expect(reassignBranchSchema.parse({ recruiterId: validApplication.id })).toEqual({ recruiterId: validApplication.id });
  });

  it.each([{}, { recruiterId: "" }, { recruiterId: "Grace Hopper" }])("refuses %o", (body) => {
    expect(reassignBranchSchema.safeParse(body).success).toBe(false);
  });
});

const validCreate = {
  company: "Mercado Libre",
  role: "Senior Frontend Engineer",
  status: "Enviado",
  cvVersionId: "3f2504e0-4f89-41d3-9a0c-0305e82c3304",
  appliedDate: "2024-04-28",
  techStack: ["React"],
};

describe("createApplicationSchema", () => {
  it("accepts a hand-typed application that names its CvVersion by id", () => {
    expect(createApplicationSchema.parse(validCreate)).toEqual(validCreate);
  });

  it("drops what the server derives", () => {
    const result = createApplicationSchema.parse({
      ...validCreate,
      id: validApplication.id,
      lastUpdated: validApplication.lastUpdated,
      timeline: validApplication.timeline,
      postulante: validApplication.postulante,
      responsable: null,
      puedeGestionar: true,
      cartaPresentacion: "Hola",
    });

    expect(result).toEqual(validCreate);
  });

  it("asks for a CvVersion id, not its name", () => {
    const result = createApplicationSchema.safeParse({ ...validCreate, cvVersionId: "v2.1 — React + TypeScript" });

    expect(result.success).toBe(false);
  });

  it.each(["linkedin.com/in/laura", "https://linkedin.com/in/laura", " http://linkedin.com/in/laura "])("keeps the contact's LinkedIn without its scheme: %j", (linkedin) => {
    const result = createApplicationSchema.parse({ ...validCreate, recruiter: { name: " Laura ", linkedin, email: "laura@meli.com" } });

    expect(result.recruiter).toEqual({ name: "Laura", linkedin: "linkedin.com/in/laura", email: "laura@meli.com" });
  });

  it.each([{ name: " " }, { name: "Laura", email: "laura" }, { name: "Laura", linkedin: "evil.test/linkedin.com" }])("refuses the contact %o", (recruiter) => {
    expect(createApplicationSchema.safeParse({ ...validCreate, recruiter }).success).toBe(false);
  });

  it("refuses a rejection as the initial stage", () => {
    expect(createApplicationSchema.safeParse({ ...validCreate, status: "Rechazado" }).success).toBe(false);
  });

  it("offers every other stage as the initial one", () => {
    expect(estadoInicialSchema.options).toEqual(["Enviado", "Entrevista Técnica", "RRHH", "Oferta"]);
  });
});

describe("archiveApplicationSchema", () => {
  it("takes the reason, trimmed", () => {
    expect(archiveApplicationSchema.parse({ motivo: "  Acepté otra oferta " })).toEqual({ motivo: "Acepté otra oferta" });
  });

  it.each([{}, { motivo: "" }, { motivo: "   " }, { motivo: "a".repeat(2001) }])("refuses %o", (body) => {
    expect(archiveApplicationSchema.safeParse(body).success).toBe(false);
  });
});

describe("cloneApplicationSchema", () => {
  it("accepts another published vacancy", () => {
    const destino = { destino: "publicada", vacanteId: "3f2504e0-4f89-41d3-9a0c-0305e82c3305" };

    expect(cloneApplicationSchema.parse(destino)).toEqual(destino);
  });

  it("accepts another posting, trimming what was typed", () => {
    expect(cloneApplicationSchema.parse({ destino: "externa", company: " Globant ", role: " Backend " })).toEqual({
      destino: "externa",
      company: "Globant",
      role: "Backend",
    });
  });

  it.each([{}, { destino: "externa", company: "Globant", role: "   " }, { destino: "publicada" }])("refuses %o", (body) => {
    expect(cloneApplicationSchema.safeParse(body).success).toBe(false);
  });
});
