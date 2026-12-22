import { describe, expect, it } from "vitest";
import { esObligatoria, guardarPreferenciasSchema, listarNotificacionesQuerySchema, TIPOS_POR_ROL } from "./notificacion.schema";

describe("TIPOS_POR_ROL", () => {
  it("offers new vacancies to the Postulante only", () => {
    expect(TIPOS_POR_ROL.postulante).toContain("NUEVA_VACANTE");
    expect(TIPOS_POR_ROL.recruiter).not.toContain("NUEVA_VACANTE");
    expect(TIPOS_POR_ROL.administrador).toEqual([]);
  });

  it("tells both parties of an evaluation what waits for them and what ended", () => {
    for (const rol of ["postulante", "recruiter"] as const) {
      expect(TIPOS_POR_ROL[rol]).toEqual(expect.arrayContaining(["EVALUACION_PENDIENTE", "RESULTADO_EVALUACION"]));
    }
  });
});

describe("esObligatoria", () => {
  it("locks follow-up reminders for the Recruiter only", () => {
    expect(esObligatoria("recruiter", "RECORDATORIO_SEGUIMIENTO")).toBe(true);
    expect(esObligatoria("postulante", "RECORDATORIO_SEGUIMIENTO")).toBe(false);
    expect(esObligatoria("recruiter", "MENSAJE_RECIBIDO")).toBe(false);
  });
});

describe("guardarPreferenciasSchema", () => {
  it("rejects a repeated tipo", () => {
    const fila = { tipo: "MENSAJE_RECIBIDO", habilitada: true, recibirEmail: false };

    expect(guardarPreferenciasSchema.safeParse([fila]).success).toBe(true);
    expect(guardarPreferenciasSchema.safeParse([fila, fila]).success).toBe(false);
  });
});

describe("listarNotificacionesQuerySchema", () => {
  it("defaults to the first page of every notification", () => {
    expect(listarNotificacionesQuerySchema.parse({})).toEqual({ vista: "todas", limite: 20 });
  });

  it("caps the page size", () => {
    expect(listarNotificacionesQuerySchema.safeParse({ limite: "51" }).success).toBe(false);
  });
});
