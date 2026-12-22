import { EventEmitter2 } from "@nestjs/event-emitter";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import { makeCorregida, makeEvaluacion, makeRama, makeRepositorioEvaluaciones, makeRepositorioResultados, PROTOTIPO_16_14 } from "../../../../../test/setup/evaluaciones-doubles";
import type { RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { EVALUACION_POR_VENCER_EVENT } from "../../domain/events/evaluacion-por-vencer.event";
import { EVALUACION_VENCIDA_EVENT } from "../../domain/events/evaluacion-vencida.event";
import { CerrarPendientesUseCase } from "../use-cases/cerrar-pendientes.use-case";
import { ConsolidarPendientesUseCase } from "../use-cases/consolidar-pendientes.use-case";
import { ConsolidarResultadosUseCase } from "../use-cases/consolidar-resultados.use-case";
import { PonerAlDiaUseCase } from "../use-cases/poner-al-dia.use-case";
import { RecordarVencimientosUseCase } from "../use-cases/recordar-vencimientos.use-case";
import { EvaluacionesJob } from "./evaluaciones.job";

/** The job over its real use cases; only the repository is a double. */
const makeJob = (repositorio: RepositorioEvaluaciones, resultados = makeRepositorioResultados().repositorio) => {
  const eventos = new EventEmitter2();
  const emit = vi.spyOn(eventos, "emit");
  const ponerAlDia = new PonerAlDiaUseCase(repositorio, eventos, makeLogger());
  const job = new EvaluacionesJob(
    new CerrarPendientesUseCase(repositorio, ponerAlDia, makeLogger()),
    new RecordarVencimientosUseCase(repositorio, eventos, makeLogger()),
    new ConsolidarPendientesUseCase(resultados, new ConsolidarResultadosUseCase(repositorio, resultados, makeLogger()), makeLogger()),
    makeLogger(),
  );

  return { job, emit };
};

describe("EvaluacionesJob", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2027-01-01T12:00:00Z") });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("expires an overdue test with its Hito and one notice, however many times it runs", async () => {
    const evaluacion = makeEvaluacion();
    const { job, emit } = makeJob(makeRepositorioEvaluaciones({ evaluaciones: [evaluacion] }));

    await job.ejecutar();
    // The in-memory repository does not take the Hitos, as the real one does on writing.
    expect(evaluacion.tomarHitos()).toEqual([expect.objectContaining({ tipo: "Evaluación vencida", autorId: null })]);
    await job.ejecutar();

    expect(evaluacion.estado).toBe("Vencida");
    expect(evaluacion.tomarHitos()).toEqual([]);
    expect(emit).toHaveBeenCalledExactlyOnceWith(EVALUACION_VENCIDA_EVENT, expect.objectContaining({ evaluacionId: "evaluacion-1", recruiterUsuarioId: "recruiter-1" }));
  });

  it("does the work once when two runs overlap", async () => {
    let soltar = (_ids: string[]) => {};
    const buscarPorCerrar = vi.fn(() => new Promise<string[]>((resolve) => (soltar = resolve)));
    const repositorio = makeRepositorioEvaluaciones({ evaluaciones: [makeEvaluacion()] }, { buscarPorCerrar });
    const { job, emit } = makeJob(repositorio);

    const primera = job.ejecutar();
    await job.ejecutar();
    soltar(["evaluacion-1"]);
    await primera;

    expect(buscarPorCerrar).toHaveBeenCalledOnce();
    expect(repositorio.reclamarRecordatorios).toHaveBeenCalledOnce();
    expect(emit).toHaveBeenCalledOnce();

    // The guard is released once the run ends.
    const segunda = job.ejecutar();
    soltar([]);
    await segunda;
    expect(buscarPorCerrar).toHaveBeenCalledTimes(2);
  });

  it("still sends the reminders when the sweep fails", async () => {
    const reclamarRecordatorios = vi.fn().mockResolvedValue([{ evaluacion: makeEvaluacion(), rama: makeRama() }]);
    const { job, emit } = makeJob(makeRepositorioEvaluaciones({}, { buscarPorCerrar: vi.fn().mockRejectedValue(new Error("down")), reclamarRecordatorios }));

    await job.ejecutar();

    expect(emit).toHaveBeenCalledExactlyOnceWith(EVALUACION_POR_VENCER_EVENT, expect.objectContaining({ usuarioId: "postulante-1" }));
  });

  it("stores the results of a verdict whose event was lost, even when the rest of the run fails", async () => {
    const evaluacion = makeCorregida(PROTOTIPO_16_14);
    const { repositorio: resultados, guardadosDe } = makeRepositorioResultados([evaluacion]);
    const falla = vi.fn().mockRejectedValue(new Error("down"));
    const repositorio = makeRepositorioEvaluaciones({ evaluaciones: [evaluacion] }, { buscarPorCerrar: falla, reclamarRecordatorios: falla });

    await makeJob(repositorio, resultados).job.ejecutar();

    expect(guardadosDe("evaluacion-1")).toHaveLength(5);
  });
});
