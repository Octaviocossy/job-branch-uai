import { describe, expect, it } from "vitest";
import { cartaPresentacionSchema, createCvVersionRequestSchema, createCvVersionSchema, cvVersionEstadoSchema, cvVersionSchema, updateCvVersionSchema } from "./cv-version.schema";

const validCvVersion = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  name: "v1.0 — Fullstack General",
  focus: "General",
  tags: ["fullstack", "general"],
  esPerfilSalida: true,
  estado: "disponible",
  tamanioBytes: 204800,
  createdAt: "2024-01-10",
  rendimiento: { applications: 12, interviews: 3 },
  snapshotVacanteId: null,
  archivoNombre: "cv.pdf",
  cartaPresentacion: null,
};

describe("cvVersionEstadoSchema", () => {
  it("accepts every documented lifecycle state", () => {
    for (const estado of ["borrador", "disponible", "seleccionado_salida", "archivado"]) {
      expect(cvVersionEstadoSchema.safeParse(estado).success).toBe(true);
    }
  });

  it("rejects an unknown state", () => {
    expect(cvVersionEstadoSchema.safeParse("publicado").success).toBe(false);
  });
});

describe("cvVersionSchema", () => {
  it("parses a valid CV version unchanged", () => {
    expect(cvVersionSchema.parse(validCvVersion)).toEqual(validCvVersion);
  });

  it("rejects a zero or negative tamanioBytes", () => {
    const result = cvVersionSchema.safeParse({ ...validCvVersion, tamanioBytes: 0 });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toContain("tamanioBytes");
    }
  });

  it("rejects an invalid estado", () => {
    const result = cvVersionSchema.safeParse({ ...validCvVersion, estado: "publicado" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toContain("estado");
    }
  });

  it("rejects a negative rendimiento.interviews", () => {
    const result = cvVersionSchema.safeParse({
      ...validCvVersion,
      rendimiento: { applications: 12, interviews: -1 },
    });

    expect(result.success).toBe(false);
  });

  it("accepts a uuid snapshotVacanteId", () => {
    const result = cvVersionSchema.safeParse({
      ...validCvVersion,
      snapshotVacanteId: "3f2504e0-4f89-41d3-9a0c-0305e82c3302",
    });

    expect(result.success).toBe(true);
  });

  it("rejects a non-uuid snapshotVacanteId", () => {
    const result = cvVersionSchema.safeParse({ ...validCvVersion, snapshotVacanteId: "not-a-uuid" });

    expect(result.success).toBe(false);
  });

  it.each(["archivoNombre", "cartaPresentacion"])("accepts a null %s and rejects an empty one", (campo) => {
    expect(cvVersionSchema.safeParse({ ...validCvVersion, [campo]: null }).success).toBe(true);
    expect(cvVersionSchema.safeParse({ ...validCvVersion, [campo]: "" }).success).toBe(false);
  });
});

describe("createCvVersionSchema", () => {
  it("omits id, createdAt, and rendimiento from the base schema", () => {
    const { id: _id, createdAt: _createdAt, rendimiento: _rendimiento, ...rest } = validCvVersion;
    const result = createCvVersionSchema.safeParse(rest);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).not.toHaveProperty("id");
      expect(result.data).not.toHaveProperty("createdAt");
      expect(result.data).not.toHaveProperty("rendimiento");
    }
  });
});

describe("createCvVersionRequestSchema", () => {
  it("accepts just name and focus, with tags optional", () => {
    const result = createCvVersionRequestSchema.safeParse({ name: "v4.0 — Backend Focus", focus: "Backend" });

    expect(result.success).toBe(true);
  });

  it("accepts an explicit tags override", () => {
    const result = createCvVersionRequestSchema.safeParse({ name: "v4.0", focus: "Backend", tags: ["backend", "node"] });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.tags).toEqual(["backend", "node"]);
    }
  });

  it("rejects an empty name", () => {
    const result = createCvVersionRequestSchema.safeParse({ name: "", focus: "Backend" });

    expect(result.success).toBe(false);
  });
});

describe("cartaPresentacionSchema", () => {
  it("trims the letter", () => {
    expect(cartaPresentacionSchema.parse("  Hola  ")).toBe("Hola");
  });

  it("rejects a blank letter", () => {
    expect(cartaPresentacionSchema.safeParse("   ").success).toBe(false);
  });

  it("admits 5000 characters and no more, saying so", () => {
    expect(cartaPresentacionSchema.safeParse("a".repeat(5000)).success).toBe(true);

    const result = cartaPresentacionSchema.safeParse("a".repeat(5001));

    expect(result.error?.issues[0]?.message).toBe("La carta admite hasta 5000 caracteres");
  });

  it("is optional when creating a version", () => {
    expect(createCvVersionRequestSchema.parse({ name: "v4", focus: "Backend", cartaPresentacion: " Hola " }).cartaPresentacion).toBe("Hola");
    expect(createCvVersionRequestSchema.safeParse({ name: "v4", focus: "Backend", cartaPresentacion: "" }).success).toBe(false);
  });
});

describe("updateCvVersionSchema", () => {
  it.each([{ name: "v5" }, { focus: "Frontend" }, { tags: [] }, { cartaPresentacion: "Hola" }])("accepts a change of one field: %o", (cambio) => {
    expect(updateCvVersionSchema.parse(cambio)).toEqual(cambio);
  });

  it("keeps a null letter, which removes it, apart from an absent one", () => {
    expect(updateCvVersionSchema.parse({ cartaPresentacion: null })).toEqual({ cartaPresentacion: null });
    expect(updateCvVersionSchema.parse({ focus: "Frontend" })).not.toHaveProperty("cartaPresentacion");
  });

  it("requires at least one field", () => {
    expect(updateCvVersionSchema.safeParse({}).success).toBe(false);
  });

  it.each(["name", "focus", "cartaPresentacion"])("rejects a blank %s", (campo) => {
    expect(updateCvVersionSchema.safeParse({ [campo]: "  " }).success).toBe(false);
  });

  it("drops what it does not let a client change", () => {
    expect(updateCvVersionSchema.parse({ focus: "Frontend", estado: "disponible", esPerfilSalida: true })).toEqual({ focus: "Frontend" });
  });
});
