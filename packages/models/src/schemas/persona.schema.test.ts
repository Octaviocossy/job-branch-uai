import { describe, expect, it } from "vitest";
import {
  actualizarMisDatosSchema,
  administradorSchema,
  createPersonaSchema,
  personaRecruiterSchema,
  personaSchema,
  personaTipoSchema,
  postulanteConPerfilSchema,
  postulanteSchema,
  postulantesConPerfilSchema,
  recruitersSchema,
} from "./persona.schema";

const validRecruiter = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  usuarioId: "5b1e2f1a-9c1a-4c3b-8f3a-2a1b3c4d5e6f",
  puestoCorporativo: "Talent Acquisition Lead",
  tipo: "recruiter",
  perNombre: "Ada",
  perApellido: "Lovelace",
  fechaContratacion: "2024-01-10",
  linkedin: "https://www.linkedin.com/in/ada",
};

const validPostulante = {
  id: "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
  usuarioId: "6ba7b811-9dad-11d1-80b4-00c04fd430c8",
  puestoCorporativo: null,
  tipo: "postulante",
  habilidadesMaster: ["typescript", "react"],
};

const validAdministrador = {
  id: "0b6c1b7e-3a54-4f6e-9a0e-1d6f0c2b7a11",
  usuarioId: "1c7d2c8f-4b65-4a7f-8b1f-2e7a1d3c8b22",
  puestoCorporativo: null,
  tipo: "administrador",
};

describe("personaTipoSchema", () => {
  it("accepts recruiter, postulante and administrador", () => {
    for (const tipo of ["recruiter", "postulante", "administrador"]) {
      expect(personaTipoSchema.safeParse(tipo).success).toBe(true);
    }
  });

  it("rejects an unknown tipo", () => {
    expect(personaTipoSchema.safeParse("admin").success).toBe(false);
  });
});

describe("personaRecruiterSchema", () => {
  it("parses a valid recruiter", () => {
    expect(personaRecruiterSchema.parse(validRecruiter)).toEqual(validRecruiter);
  });

  it("parses a recruiter with no LinkedIn yet", () => {
    expect(personaRecruiterSchema.parse({ ...validRecruiter, linkedin: null })).toMatchObject({ linkedin: null });
  });

  it("rejects a recruiter missing fechaContratacion", () => {
    const { fechaContratacion: _fechaContratacion, ...rest } = validRecruiter;
    const result = personaRecruiterSchema.safeParse(rest);

    expect(result.success).toBe(false);
  });
});

describe("postulanteSchema", () => {
  it("parses a valid postulante", () => {
    expect(postulanteSchema.parse(validPostulante)).toEqual(validPostulante);
  });
});

describe("administradorSchema", () => {
  it("parses a valid administrador", () => {
    expect(administradorSchema.parse(validAdministrador)).toEqual(validAdministrador);
  });

  it("rejects an administrador with a different tipo literal", () => {
    expect(administradorSchema.safeParse({ ...validAdministrador, tipo: "postulante" }).success).toBe(false);
  });
});

describe("personaSchema", () => {
  it("parses a valid recruiter", () => {
    expect(personaSchema.parse(validRecruiter)).toEqual(validRecruiter);
  });

  it("parses a valid postulante", () => {
    expect(personaSchema.parse(validPostulante)).toEqual(validPostulante);
  });

  it("parses a valid administrador", () => {
    expect(personaSchema.parse(validAdministrador)).toEqual(validAdministrador);
  });

  it("rejects an unknown tipo discriminant", () => {
    const result = personaSchema.safeParse({ ...validRecruiter, tipo: "admin" });

    expect(result.success).toBe(false);
  });
});

describe("createPersonaSchema", () => {
  it("parses an administrador without an id", () => {
    const { id: _id, ...input } = validAdministrador;

    expect(createPersonaSchema.parse(input)).toEqual(input);
  });
});

describe("actualizarMisDatosSchema", () => {
  it("takes a LinkedIn address", () => {
    expect(actualizarMisDatosSchema.parse({ linkedin: "https://ar.linkedin.com/in/ada" })).toEqual({ linkedin: "https://ar.linkedin.com/in/ada" });
  });

  it("clears it with null", () => {
    expect(actualizarMisDatosSchema.parse({ linkedin: null })).toEqual({ linkedin: null });
  });

  it("drops the name and the email, which belong to the account", () => {
    expect(actualizarMisDatosSchema.parse({ linkedin: null, nombre: "Otra", email: "otra@example.com" })).toEqual({ linkedin: null });
  });

  it.each([{}, { linkedin: "" }, { linkedin: "http://www.linkedin.com/in/ada" }])("refuses %o", (body) => {
    expect(actualizarMisDatosSchema.safeParse(body).success).toBe(false);
  });
});

describe("recruitersSchema", () => {
  it("wraps the accounts in items", () => {
    const items = [{ usuarioId: validRecruiter.usuarioId, nombre: "Ada Lovelace", email: "ada@example.com" }];

    expect(recruitersSchema.parse({ items })).toEqual({ items });
  });
});

describe("postulanteConPerfilSchema", () => {
  const candidata = {
    usuarioId: "5b1e2f1a-9c1a-4c3b-8f3a-2a1b3c4d5e6f",
    nombre: "Ana Pérez",
    perfil: { nombre: "v2.0 — Frontend", enfoque: "Frontend", tecnologias: ["React"] },
  };

  it("carries the Output Profile and drops any contact data", () => {
    const parsed = postulanteConPerfilSchema.parse({ ...candidata, email: "ana@example.com" });

    expect(parsed).toEqual(candidata);
  });

  it("wraps the list in items", () => {
    expect(postulantesConPerfilSchema.parse({ items: [candidata] })).toEqual({ items: [candidata] });
  });
});
