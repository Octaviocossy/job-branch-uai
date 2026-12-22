import { describe, expect, it } from "vitest";
import { aplicarCambios, PreferenciaInvalidaError, preferenciasPorDefecto, resolverPreferencias } from "./preferencias";

describe("preferenciasPorDefecto", () => {
  it("enables every tipo of the role in the app and none by email", () => {
    const preferencias = preferenciasPorDefecto("postulante");

    expect(preferencias).toHaveLength(6);
    expect(preferencias.every((preferencia) => preferencia.habilitada && !preferencia.recibirEmail)).toBe(true);
  });

  it("marks follow-up reminders as mandatory for the Recruiter", () => {
    expect(preferenciasPorDefecto("recruiter").filter((preferencia) => preferencia.obligatoria)).toEqual([
      { tipo: "RECORDATORIO_SEGUIMIENTO", habilitada: true, recibirEmail: false, obligatoria: true },
    ]);
  });
});

describe("resolverPreferencias", () => {
  it("falls back to the default of a tipo that was never stored", () => {
    const guardada = { tipo: "MENSAJE_RECIBIDO" as const, habilitada: false, recibirEmail: false, obligatoria: false };
    const resueltas = resolverPreferencias("recruiter", [guardada]);

    expect(resueltas).toHaveLength(5);
    expect(resueltas.find((preferencia) => preferencia.tipo === "MENSAJE_RECIBIDO")?.habilitada).toBe(false);
    expect(resueltas.find((preferencia) => preferencia.tipo === "CAMBIO_ESTADO_RAMA")?.habilitada).toBe(true);
  });
});

describe("aplicarCambios", () => {
  const actuales = preferenciasPorDefecto("recruiter");

  it("changes only the tipos it was given", () => {
    const nuevas = aplicarCambios("recruiter", actuales, [{ tipo: "MENSAJE_RECIBIDO", habilitada: true, recibirEmail: true }]);

    expect(nuevas.filter((preferencia) => preferencia.recibirEmail).map((preferencia) => preferencia.tipo)).toEqual(["MENSAJE_RECIBIDO"]);
  });

  it("refuses to turn a mandatory tipo off, but lets its email change", () => {
    expect(() => aplicarCambios("recruiter", actuales, [{ tipo: "RECORDATORIO_SEGUIMIENTO", habilitada: false, recibirEmail: false }])).toThrow(PreferenciaInvalidaError);
    expect(() => aplicarCambios("recruiter", actuales, [{ tipo: "RECORDATORIO_SEGUIMIENTO", habilitada: true, recibirEmail: true }])).not.toThrow();
  });

  it("refuses a tipo the role does not receive", () => {
    expect(() => aplicarCambios("recruiter", actuales, [{ tipo: "NUEVA_VACANTE", habilitada: true, recibirEmail: false }])).toThrow(PreferenciaInvalidaError);
  });
});
