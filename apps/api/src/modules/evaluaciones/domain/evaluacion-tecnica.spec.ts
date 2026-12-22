import type { ApplicationStatus, EvaluacionEstado } from "@repo/models";
import { describe, expect, it } from "vitest";
import { ASIGNADA, makeEvaluacion, makePlantilla, makeRama, PUBLICADA } from "../../../../test/setup/evaluaciones-doubles";
import { FechaLimiteInvalidaError, PlantillaNoActivaError } from "./errors/evaluaciones.errors";
import { EvaluacionTecnica } from "./evaluacion-tecnica";
import type { RamaDeEvaluacion } from "./evaluaciones.repository";

const AHORA = new Date("2026-12-22T12:00:00Z");
const LIMITE = new Date("2026-12-31T02:59:00Z");
const activa = () => makePlantilla({ activa: true, fechaPublicacion: PUBLICADA });
const asignar = (cambios: Partial<Parameters<typeof EvaluacionTecnica.asignar>[0]> = {}) =>
  EvaluacionTecnica.asignar({ ramaId: "rama-1", plantilla: activa(), recruiterUsuarioId: "recruiter-1", fechaLimite: LIMITE, ...cambios }, AHORA);

describe("EvaluacionTecnica.asignar", () => {
  it("waits to be taken, worth what its template adds up to", () => {
    const evaluacion = asignar();

    expect(evaluacion.estado).toBe("Asignada");
    expect(evaluacion.datos).toMatchObject({ ramaId: "rama-1", recruiterUsuarioId: "recruiter-1", fechaAsignacion: AHORA, fechaLimite: LIMITE, puntajeMaximo: 100 });
  });

  it("asks for one Hito by the Recruiter, which names the test, its version and the local deadline", () => {
    const evaluacion = asignar();

    expect(evaluacion.tomarHitos()).toEqual([
      { tipo: "Evaluación asignada", observaciones: 'Test "Frontend semi senior" v1.0, para entregar hasta el 30/12/2026, 23:59.', autorId: "recruiter-1", momento: AHORA },
    ]);
    expect(evaluacion.tomarHitos()).toEqual([]);
  });

  it.each([
    ["a draft", makePlantilla()],
    ["an archived template", makePlantilla({ activa: false, fechaPublicacion: PUBLICADA })],
  ])("refuses %s", (_caso, plantilla) => {
    expect(() => asignar({ plantilla })).toThrow(PlantillaNoActivaError);
  });

  it.each([
    ["this instant", AHORA],
    ["a past one", new Date("2026-12-22T11:59:59Z")],
  ])("refuses %s as deadline", (_caso, fechaLimite) => {
    expect(() => asignar({ fechaLimite })).toThrow(FechaLimiteInvalidaError);
  });
});

describe("esVigente", () => {
  it.each<[EvaluacionEstado, boolean]>([
    ["Asignada", true],
    ["EnCurso", true],
    ["Entregada", false],
    ["PendienteRevision", false],
    ["Corregida", false],
    ["Vencida", false],
    ["Archivada", false],
  ])("is %s current: %s", (estado, vigente) => {
    expect(makeEvaluacion({ estado }).esVigente()).toBe(vigente);
  });
});

describe("cerrarConRama", () => {
  const DESPUES = new Date("2026-12-11T12:00:00Z");
  const ANTES = new Date("2026-12-09T12:00:00Z");

  const cerrada = (estado: EvaluacionEstado, rama: Partial<RamaDeEvaluacion>) => {
    const evaluacion = makeEvaluacion({ estado, fechaVeredicto: estado === "Corregida" ? DESPUES : null });
    evaluacion.cerrarConRama(makeRama(rama));

    return evaluacion;
  };

  it.each<[string, EvaluacionEstado, Partial<RamaDeEvaluacion>, EvaluacionEstado]>([
    ["an open branch leaves an unfinished one", "Asignada", {}, "Asignada"],
    ["an open branch leaves a corrected one", "Corregida", {}, "Corregida"],
    ["an archived branch takes an unfinished one", "EnCurso", { archivada: true, ultimoCierre: DESPUES }, "Archivada"],
    ["an archived branch takes a corrected one", "Corregida", { archivada: true, ultimoCierre: DESPUES }, "Archivada"],
    ["an archived branch takes an expired one", "Vencida", { archivada: true, ultimoCierre: DESPUES }, "Archivada"],
    ["an archived branch leaves an archived one as it is", "Archivada", { archivada: true, ultimoCierre: DESPUES }, "Archivada"],
    ["a branch in Oferta cancels an unfinished one", "PendienteRevision", { status: "Oferta" as ApplicationStatus, ultimoCierre: DESPUES }, "Archivada"],
    ["a rejected branch cancels an unfinished one", "Asignada", { status: "Rechazado" as ApplicationStatus, ultimoCierre: DESPUES }, "Archivada"],
    ["a rejected branch leaves a corrected one", "Corregida", { status: "Rechazado" as ApplicationStatus, ultimoCierre: DESPUES }, "Corregida"],
    ["a branch reactivated after closing cancels what was unfinished by then", "Asignada", { ultimoCierre: DESPUES }, "Archivada"],
    ["a branch reactivated after closing leaves a corrected one", "Corregida", { ultimoCierre: DESPUES }, "Corregida"],
    ["a reactivated branch leaves one assigned after it closed", "Asignada", { ultimoCierre: ANTES }, "Asignada"],
  ])("%s", (_caso, estado, rama, esperado) => {
    expect(cerrada(estado, rama).estado).toBe(esperado);
  });

  it("keeps the outcome of the one it archives, and records no Hito", () => {
    const evaluacion = makeEvaluacion({ estado: "Corregida", fechaVeredicto: DESPUES, puntajeObtenido: 80, aprobada: true });

    evaluacion.cerrarConRama(makeRama({ archivada: true }));

    expect(evaluacion.datos).toMatchObject({ estado: "Archivada", puntajeObtenido: 80, aprobada: true, fechaAsignacion: ASIGNADA });
    expect(evaluacion.tomarHitos()).toEqual([]);
  });
});

describe("toModel", () => {
  it("shows the outcome only once there is a verdict", () => {
    const sinVeredicto = makeEvaluacion({ estado: "PendienteRevision", puntajeObtenido: 40 });
    const corregida = makeEvaluacion({ estado: "Corregida", fechaVeredicto: AHORA, puntajeObtenido: 80, aprobada: true });

    expect(sinVeredicto.toModel(makeRama(), "recruiter-1")).toMatchObject({ puntajeObtenido: null, aprobada: null, fechaVeredicto: null });
    expect(corregida.toModel(makeRama(), "postulante-1")).toMatchObject({ puntajeObtenido: 80, aprobada: true, fechaVeredicto: AHORA.toISOString() });
  });

  it.each([
    ["the responsible Recruiter", "recruiter-1", true],
    ["the Postulante", "postulante-1", false],
  ])("tells whether %s corrects it", (_quien, lectorId, puedeCorregir) => {
    expect(makeEvaluacion().toModel(makeRama(), lectorId)).toMatchObject({ puedeCorregir, puesto: "Frontend Engineer", postulante: "Ana Pérez" });
  });
});
