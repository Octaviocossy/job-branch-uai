import { describe, expect, it } from "vitest";
import { guardarSuscripcionSchema } from "./suscripcion.schema";

describe("guardarSuscripcionSchema", () => {
  it("needs at least one technology", () => {
    const result = guardarSuscripcionSchema.safeParse({ tecnologias: [] });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toContain("tecnologias");
  });

  it("reads a missing modalidad and seniority as any", () => {
    expect(guardarSuscripcionSchema.parse({ tecnologias: ["React"] })).toEqual({ tecnologias: ["React"], modalidad: null, seniority: null });
  });
});
