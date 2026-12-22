import { describe, expect, it } from "vitest";
import { criteriosQuerySchema, guardarVacanteSchema, vacanteSchema } from "./vacante.schema";

const externa = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  titulo: "Senior Frontend Engineer",
  descripcion: "Buscamos un desarrollador frontend senior con experiencia en React.",
  tecnologiasRequeridas: ["React", "TypeScript"],
  rangoSalarial: "USD 4.000–5.500",
  empresaId: "3f2504e0-4f89-41d3-9a0c-0305e82c3302",
  recruiterUsuarioId: null,
  estado: null,
  modalidad: null,
  seniority: null,
  fechaPublicacion: null,
  fechaVencimiento: null,
  fechaCierre: null,
};

describe("vacanteSchema", () => {
  it("parses an external vacante unchanged", () => {
    expect(vacanteSchema.parse(externa)).toEqual(externa);
  });

  it("rejects an empty titulo", () => {
    const result = vacanteSchema.safeParse({ ...externa, titulo: "" });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toContain("titulo");
  });

  it("rejects a non-UUID empresaId", () => {
    const result = vacanteSchema.safeParse({ ...externa, empresaId: "not-a-uuid" });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toContain("empresaId");
  });

  it("rejects a non-array tecnologiasRequeridas", () => {
    expect(vacanteSchema.safeParse({ ...externa, tecnologiasRequeridas: "React" }).success).toBe(false);
  });

  it("rejects an unknown estado", () => {
    expect(vacanteSchema.safeParse({ ...externa, estado: "Abierta" }).success).toBe(false);
  });
});

describe("guardarVacanteSchema", () => {
  const completa = {
    publicar: true,
    titulo: "Backend Engineer",
    empresa: "Acme",
    descripcion: "API en Node.js",
    tecnologias: ["Node.js"],
    modalidad: "Remoto",
    seniority: "Senior",
    fechaVencimiento: "2030-01-31",
  };

  it("saves a draft with nothing but a titulo", () => {
    expect(guardarVacanteSchema.safeParse({ publicar: false, titulo: "Borrador" }).success).toBe(true);
  });

  it("publishes a complete vacante", () => {
    expect(guardarVacanteSchema.safeParse(completa).success).toBe(true);
  });

  it("names every field missing for a publication", () => {
    const result = guardarVacanteSchema.safeParse({ publicar: true, titulo: "Backend Engineer", tecnologias: [] });
    const campos = result.error?.issues.map((issue) => issue.path[0]);

    expect(campos).toEqual(expect.arrayContaining(["empresa", "descripcion", "tecnologias", "modalidad", "seniority", "fechaVencimiento"]));
  });
});

describe("criteriosQuerySchema", () => {
  it("reads the comma-separated tecnologias of a query string", () => {
    expect(criteriosQuerySchema.parse({ tecnologias: "React,C#" }).tecnologias).toEqual(["C#", "React"]);
  });

  it("reads a missing tecnologias as none", () => {
    expect(criteriosQuerySchema.parse({}).tecnologias).toEqual([]);
  });
});
