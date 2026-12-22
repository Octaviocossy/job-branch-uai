import { EventEmitter2 } from "@nestjs/event-emitter";
import type { ApplicationStatus, AsignarEvaluacionInput, EvaluacionEstado } from "@repo/models";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
import type { RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { EVALUACION_ASIGNADA_EVENT } from "../../domain/events/evaluacion-asignada.event";
import { EVALUACION_POR_VENCER_EVENT } from "../../domain/events/evaluacion-por-vencer.event";
import { EVALUACION_VENCIDA_EVENT } from "../../domain/events/evaluacion-vencida.event";
import { AsignarEvaluacionUseCase } from "./asignar-evaluacion.use-case";
import { CerrarEvaluacionesDeRamaUseCase } from "./cerrar-evaluaciones-de-rama.use-case";
import { CerrarPendientesUseCase } from "./cerrar-pendientes.use-case";
import { ListarEvaluacionesUseCase } from "./listar-evaluaciones.use-case";
import { ListarPlantillasCompatiblesUseCase } from "./listar-plantillas-compatibles.use-case";
import { PonerAlDiaUseCase } from "./poner-al-dia.use-case";
import { RecordarVencimientosUseCase } from "./recordar-vencimientos.use-case";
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

const conEventos = () => {
  const eventos = new EventEmitter2();

  return { eventos, emit: vi.spyOn(eventos, "emit") };
};

const ponerAlDia = (repositorio: RepositorioEvaluaciones, eventos = new EventEmitter2()) => new PonerAlDiaUseCase(repositorio, eventos, makeLogger());

const ver = (repositorio: RepositorioEvaluaciones) => new VerEvaluacionUseCase(repositorio, ponerAlDia(repositorio), makeLogger());

/** Past the deadline of `makeEvaluacion`, or before it. */
const DESPUES_DEL_LIMITE = new Date("2027-01-01T12:00:00Z");
const ANTES_DEL_LIMITE = new Date("2026-12-22T12:00:00Z");

const VENCIDA = { evaluacionId: "evaluacion-1", ramaId: "rama-1", recruiterUsuarioId: "recruiter-1", postulante: "Ana Pérez", titulo: "Frontend semi senior" };

describe("ListarEvaluacionesUseCase and VerEvaluacionUseCase", () => {
  const evaluaciones = () => makeRepositorioEvaluaciones({ evaluaciones: [makeEvaluacion()] });

  beforeEach(() => {
    vi.useFakeTimers({ now: ANTES_DEL_LIMITE });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["the responsible Recruiter", "recruiter-1", true],
    ["the Postulante", "postulante-1", false],
  ])("shows %s the evaluations of their branch", async (_quien, lectorId, puedeCorregir) => {
    const repositorio = evaluaciones();

    const lista = await new ListarEvaluacionesUseCase(repositorio, makeLogger()).execute(lectorId);
    const una = await ver(repositorio).execute(lectorId, "evaluacion-1");

    expect(lista).toEqual([una]);
    expect(una).toMatchObject({ id: "evaluacion-1", puedeCorregir });
  });

  it("answers EVALUACION_NO_ENCONTRADA to anyone who is not a party", async () => {
    const repositorio = evaluaciones();
    const useCase = ver(repositorio);

    await expect(useCase.execute("recruiter-2", "evaluacion-1")).rejects.toThrow(EvaluacionNoEncontradaError);
    await expect(useCase.execute("recruiter-1", "evaluacion-2")).rejects.toThrow(EvaluacionNoEncontradaError);
    expect(repositorio.modificar).not.toHaveBeenCalled();
  });

  it("expires an overdue one as it is opened", async () => {
    vi.setSystemTime(DESPUES_DEL_LIMITE);

    await expect(ver(evaluaciones()).execute("postulante-1", "evaluacion-1")).resolves.toMatchObject({ estado: "Vencida" });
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

describe("PonerAlDiaUseCase", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: DESPUES_DEL_LIMITE });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("expires an overdue one, and tells the responsible Recruiter only on the change", async () => {
    const evaluacion = makeEvaluacion();
    const { eventos, emit } = conEventos();
    const useCase = ponerAlDia(makeRepositorioEvaluaciones({ evaluaciones: [evaluacion] }), eventos);

    await useCase.execute("evaluacion-1");
    await useCase.execute("evaluacion-1");

    expect(evaluacion.estado).toBe("Vencida");
    expect(emit).toHaveBeenCalledExactlyOnceWith(EVALUACION_VENCIDA_EVENT, VENCIDA);
  });

  it("announces nothing when it cancels one of a closed branch", async () => {
    const { eventos, emit } = conEventos();
    const repositorio = makeRepositorioEvaluaciones({ rama: makeRama({ archivada: true }), evaluaciones: [makeEvaluacion()] });

    await expect(ponerAlDia(repositorio, eventos).execute("evaluacion-1")).resolves.toMatchObject({ evaluacion: { estado: "Archivada" } });
    expect(emit).not.toHaveBeenCalled();
  });

  it("answers nothing for an evaluation that does not exist", async () => {
    await expect(ponerAlDia(makeRepositorioEvaluaciones()).execute("evaluacion-9")).resolves.toBeNull();
  });
});

describe("CerrarPendientesUseCase", () => {
  it("goes on with the rest when one fails", async () => {
    const execute = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue(null);
    const repositorio = makeRepositorioEvaluaciones({ evaluaciones: [makeEvaluacion(), makeEvaluacion({ id: "evaluacion-2" })] });
    const logger = makeLogger();

    await new CerrarPendientesUseCase(repositorio, { execute } as unknown as PonerAlDiaUseCase, logger).execute();

    expect(execute.mock.calls).toEqual([["evaluacion-1"], ["evaluacion-2"]]);
    expect(logger.error).toHaveBeenCalledOnce();
  });
});

describe("RecordarVencimientosUseCase", () => {
  it("tells the Postulante of each reminder it claimed", async () => {
    const evaluacion = makeEvaluacion();
    const repositorio = makeRepositorioEvaluaciones({}, { reclamarRecordatorios: vi.fn().mockResolvedValue([{ evaluacion, rama: makeRama() }]) });
    const { eventos, emit } = conEventos();

    await new RecordarVencimientosUseCase(repositorio, eventos, makeLogger()).execute();

    expect(emit).toHaveBeenCalledExactlyOnceWith(EVALUACION_POR_VENCER_EVENT, {
      evaluacionId: "evaluacion-1",
      ramaId: "rama-1",
      usuarioId: "postulante-1",
      titulo: "Frontend semi senior",
      fechaLimite: evaluacion.datos.fechaLimite,
    });
  });
});
