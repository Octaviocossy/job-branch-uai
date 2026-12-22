import type { HitoTipo } from "@repo/models";
import { describe, expect, it } from "vitest";
import { puedeLeer } from "./visibilidad-hito";

const POSTULANTE = "postulante";
const RECRUITER = "recruiter";
const ADMINISTRADOR = "administrador";
// The one who answers for the branch after a reassignment, who did not write what the previous one did.
const SUCESOR = "sucesor";

describe("puedeLeer", () => {
  it.each([
    [POSTULANTE, POSTULANTE, true],
    [POSTULANTE, RECRUITER, false],
    [POSTULANTE, ADMINISTRADOR, false],
    [RECRUITER, POSTULANTE, false],
    [RECRUITER, RECRUITER, true],
    [RECRUITER, ADMINISTRADOR, true],
    [SUCESOR, RECRUITER, true],
    [SUCESOR, POSTULANTE, false],
  ])("lets %s read what %s wrote: %s", (lector, autorId, esperado) => {
    expect(puedeLeer(lector, POSTULANTE, { autorId, tipo: "RRHH" })).toBe(esperado);
  });

  it.each([POSTULANTE, RECRUITER, SUCESOR])("lets %s read what SYSTEM wrote", (lector) => {
    expect(puedeLeer(lector, POSTULANTE, { autorId: null, tipo: "Asignación de responsable" })).toBe(true);
    expect(puedeLeer(lector, POSTULANTE, { autorId: null, tipo: "Postulación" })).toBe(true);
  });

  it.each([
    [POSTULANTE, ADMINISTRADOR],
    [POSTULANTE, RECRUITER],
    [RECRUITER, ADMINISTRADOR],
  ])("lets %s read an assignment made by %s", (lector, autorId) => {
    expect(puedeLeer(lector, POSTULANTE, { autorId, tipo: "Asignación de responsable" })).toBe(true);
  });

  it.each<HitoTipo>(["Evaluación asignada", "Evaluación entregada", "Evaluación corregida", "Evaluación vencida"])("lets both parties read a %s, whoever caused it", (tipo) => {
    for (const autorId of [POSTULANTE, RECRUITER]) {
      expect(puedeLeer(POSTULANTE, POSTULANTE, { autorId, tipo })).toBe(true);
      expect(puedeLeer(RECRUITER, POSTULANTE, { autorId, tipo })).toBe(true);
    }
  });

  it.each<HitoTipo>(["Postulación", "Candidato Rechazado", "Archivo", "Reactivación"])("keeps a %s by the other party from the reader", (tipo) => {
    expect(puedeLeer(POSTULANTE, POSTULANTE, { autorId: RECRUITER, tipo })).toBe(false);
    expect(puedeLeer(RECRUITER, POSTULANTE, { autorId: POSTULANTE, tipo })).toBe(false);
  });
});
