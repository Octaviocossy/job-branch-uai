import { EventEmitter2 } from "@nestjs/event-emitter";
import type { ApplicationStatus, AsignarEvaluacionInput, EvaluacionEstado } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import { makeCatalogoPlantillas, makeEvaluacion, makePlantilla, makeRama, makeRepositorioEvaluaciones, PUBLICADA } from "../../../../../test/setup/evaluaciones-doubles";
import {
  EvaluacionNoEncontradaError,
  EvaluacionVigenteError,
  FechaLimiteInvalidaError,
  PlantillaNoActivaError,
  ProcesoCerradoError,
  RamaNoEncontradaError,
} from "../../domain/errors/evaluaciones.errors";
import { EVALUACION_ASIGNADA_EVENT } from "../../domain/events/evaluacion-asignada.event";
import { AsignarEvaluacionUseCase } from "./asignar-evaluacion.use-case";
import { CerrarEvaluacionesDeRamaUseCase } from "./cerrar-evaluaciones-de-rama.use-case";
import { ListarEvaluacionesUseCase } from "./listar-evaluaciones.use-case";
import { ListarPlantillasCompatiblesUseCase } from "./listar-plantillas-compatibles.use-case";
import { VerEvaluacionUseCase } from "./ver-evaluacion.use-case";

const INPUT: AsignarEvaluacionInput = { ramaId: "rama-1", plantillaId: "plantilla-1", fechaLimite: "2099-01-31T23:59:00-03:00" };

const activa = (overrides = {}) => makePlantilla({ activa: true, fechaPublicacion: PUBLICADA, ...overrides });

const asignar = (datos: Parameters<typeof makeRepositorioEvaluaciones>[0] = {}) => {
  const evaluaciones = makeRepositorioEvaluaciones({ plantillas: [activa()], ...datos });
  const eventos = new EventEmitter2();
  const emit = vi.spyOn(eventos, "emit");

  return { evaluaciones, emit, useCase: new AsignarEvaluacionUseCase(evaluaciones, eventos, makeLogger()) };
};

describe("AsignarEvaluacionUseCase", () => {
  it("assigns the template to the branch, and tells once it is stored who has to take it", async () => {
    const { useCase, emit } = asignar();

    const evaluacion = await useCase.execute("recruiter-1", INPUT);

    expect(evaluacion).toMatchObject({ ramaId: "rama-1", estado: "Asignada", puntajeMaximo: 100, puedeCorregir: true, fechaLimite: "2099-02-01T02:59:00.000Z" });
    expect(emit).toHaveBeenCalledExactlyOnceWith(EVALUACION_ASIGNADA_EVENT, {
      evaluacionId: evaluacion.id,
      ramaId: "rama-1",
      usuarioId: "postulante-1",
      titulo: "Frontend semi senior",
      fechaLimite: new Date("2099-02-01T02:59:00Z"),
    });
  });

  it.each([
    ["a branch that does not exist", { rama: null }],
    ["another Recruiter's branch, even a closed one", { rama: makeRama({ recruiterUsuarioId: "recruiter-2", archivada: true }) }],
  ])("answers RAMA_NO_ENCONTRADA for %s", async (_caso, datos) => {
    const { useCase, emit } = asignar(datos);

    await expect(useCase.execute("recruiter-1", INPUT)).rejects.toThrow(RamaNoEncontradaError);
    expect(emit).not.toHaveBeenCalled();
  });

  it.each([
    ["archived", makeRama({ archivada: true })],
    ["in Oferta", makeRama({ status: "Oferta" as ApplicationStatus })],
    ["rejected", makeRama({ status: "Rechazado" as ApplicationStatus })],
  ])("answers PROCESO_CERRADO for a branch that is %s, before looking at its evaluations", async (_caso, rama) => {
    const { useCase } = asignar({ rama, evaluaciones: [makeEvaluacion()] });

    await expect(useCase.execute("recruiter-1", INPUT)).rejects.toThrow(ProcesoCerradoError);
  });

  it.each<EvaluacionEstado>(["Asignada", "EnCurso"])("answers EVALUACION_VIGENTE while one of the same template is %s", async (estado) => {
    const { useCase, emit } = asignar({ evaluaciones: [makeEvaluacion({ estado })] });

    await expect(useCase.execute("recruiter-1", INPUT)).rejects.toThrow(EvaluacionVigenteError);
    expect(emit).not.toHaveBeenCalled();
  });

  it.each<EvaluacionEstado>(["Entregada", "PendienteRevision", "Corregida", "Vencida", "Archivada"])("assigns the template again when the earlier one is %s", async (estado) => {
    const { useCase } = asignar({ evaluaciones: [makeEvaluacion({ estado })] });

    await expect(useCase.execute("recruiter-1", INPUT)).resolves.toMatchObject({ estado: "Asignada" });
  });

  it("refuses a template that is no longer active (PLANTILLA_NO_ACTIVA)", async () => {
    const { useCase } = asignar({ plantillas: [makePlantilla({ activa: false, fechaPublicacion: PUBLICADA })] });

    await expect(useCase.execute("recruiter-1", INPUT)).rejects.toThrow(PlantillaNoActivaError);
  });

  it("refuses a deadline already past (FECHA_LIMITE_INVALIDA), and announces nothing", async () => {
    const { useCase, emit } = asignar();

    await expect(useCase.execute("recruiter-1", { ...INPUT, fechaLimite: "2020-01-01T00:00:00Z" })).rejects.toThrow(FechaLimiteInvalidaError);
    expect(emit).not.toHaveBeenCalled();
  });

  it("announces nothing when storing it fails", async () => {
    const evaluaciones = makeRepositorioEvaluaciones({}, { agregar: vi.fn().mockRejectedValue(new Error("down")) });
    const eventos = new EventEmitter2();
    const emit = vi.spyOn(eventos, "emit");

    await expect(new AsignarEvaluacionUseCase(evaluaciones, eventos, makeLogger()).execute("recruiter-1", INPUT)).rejects.toThrow("down");
    expect(emit).not.toHaveBeenCalled();
  });
});

describe("ListarPlantillasCompatiblesUseCase", () => {
  const plantillas = [activa({ id: "react", titulo: "React" }), activa({ id: "go", titulo: "Go", tecnologias: ["Go"] }), makePlantilla({ id: "borrador" })];

  it("offers the active templates that share a technology with the Vacante", async () => {
    const useCase = new ListarPlantillasCompatiblesUseCase(makeRepositorioEvaluaciones(), makeCatalogoPlantillas(plantillas), makeLogger());

    await expect(useCase.execute("recruiter-1", "rama-1")).resolves.toEqual([expect.objectContaining({ id: "react" })]);
  });

  it("hides another Recruiter's branch", async () => {
    const useCase = new ListarPlantillasCompatiblesUseCase(makeRepositorioEvaluaciones(), makeCatalogoPlantillas(plantillas), makeLogger());

    await expect(useCase.execute("recruiter-2", "rama-1")).rejects.toThrow(RamaNoEncontradaError);
  });
});

describe("ListarEvaluacionesUseCase and VerEvaluacionUseCase", () => {
  const evaluaciones = () => makeRepositorioEvaluaciones({ evaluaciones: [makeEvaluacion()] });

  it.each([
    ["the responsible Recruiter", "recruiter-1", true],
    ["the Postulante", "postulante-1", false],
  ])("shows %s the evaluations of their branch", async (_quien, lectorId, puedeCorregir) => {
    const repositorio = evaluaciones();

    const lista = await new ListarEvaluacionesUseCase(repositorio, makeLogger()).execute(lectorId);
    const una = await new VerEvaluacionUseCase(repositorio, makeLogger()).execute(lectorId, "evaluacion-1");

    expect(lista).toEqual([una]);
    expect(una).toMatchObject({ id: "evaluacion-1", puedeCorregir });
  });

  it("answers EVALUACION_NO_ENCONTRADA to anyone who is not a party", async () => {
    const useCase = new VerEvaluacionUseCase(evaluaciones(), makeLogger());

    await expect(useCase.execute("recruiter-2", "evaluacion-1")).rejects.toThrow(EvaluacionNoEncontradaError);
    await expect(useCase.execute("recruiter-1", "evaluacion-2")).rejects.toThrow(EvaluacionNoEncontradaError);
  });
});

describe("CerrarEvaluacionesDeRamaUseCase", () => {
  it("lets every evaluation of the branch decide from it", async () => {
    const pendiente = makeEvaluacion();
    const corregida = makeEvaluacion({ id: "evaluacion-2", estado: "Corregida" });
    const repositorio = makeRepositorioEvaluaciones({ rama: makeRama({ status: "Rechazado" }), evaluaciones: [pendiente, corregida] });

    await new CerrarEvaluacionesDeRamaUseCase(repositorio, makeLogger()).execute("rama-1");

    expect([pendiente.estado, corregida.estado]).toEqual(["Archivada", "Corregida"]);
  });
});
