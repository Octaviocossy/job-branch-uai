import { describe, expect, it } from "vitest";
import { completarPlantilla, PLANTILLAS_FOLLOWUP } from "./followup-templates";

const DATOS = { nombre: "Alan Turing", rol: "Backend Engineer", empresa: "Acme", firmante: "Ada Lovelace" };

describe("completarPlantilla", () => {
  it("fills every occurrence of each placeholder", () => {
    expect(completarPlantilla("[ROL] en [EMPRESA]: [NOMBRE], [ROL]. [TU NOMBRE]", DATOS)).toBe("Backend Engineer en Acme: Alan Turing, Backend Engineer. Ada Lovelace");
  });

  it("does not read a value as another placeholder, nor as a replacement pattern", () => {
    expect(completarPlantilla("[NOMBRE] · [EMPRESA]", { ...DATOS, nombre: "[EMPRESA]", empresa: "$& Co" })).toBe("[EMPRESA] · $& Co");
  });
});

describe("PLANTILLAS_FOLLOWUP", () => {
  it.each(["postulante", "recruiter"] as const)("offers three templates to write to a %s, none left with a placeholder", (rol) => {
    const plantillas = PLANTILLAS_FOLLOWUP[rol];

    expect(plantillas.map(({ label }) => label)).toEqual(["Seguimiento", "Después de la entrevista técnica", "Proceso demorado"]);
    for (const { subject, body } of plantillas) {
      expect(completarPlantilla(subject, DATOS)).not.toMatch(/[[\]]/);
      const cuerpo = completarPlantilla(body, DATOS);
      expect(cuerpo).not.toMatch(/[[\]]/);
      expect(cuerpo).toContain("Hola Alan Turing,");
      expect(cuerpo).toContain("Ada Lovelace");
    }
  });
});
