import type { Application, Hito } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import { makeOrigenRepository, makePreferenciaRepository } from "../../../../../test/setup/notificaciones-doubles";
import type { EmitirNotificacionUseCase } from "../use-cases/emitir-notificacion.use-case";
import { CambioEstadoRamaListener } from "./cambio-estado-rama.listener";
import { EvaluacionListener } from "./evaluacion.listener";
import { MensajeEnviadoListener } from "./mensaje-enviado.listener";
import { PersonaCreatedListener } from "./persona-created.listener";
import { RecordatorioPendienteListener } from "./recordatorio-pendiente.listener";

const setup = (execute = vi.fn().mockResolvedValue("emitida")) => ({
  execute,
  emitir: { execute } as unknown as EmitirNotificacionUseCase,
  origenes: makeOrigenRepository({ describirRama: vi.fn().mockResolvedValue({ puesto: "Backend", empresa: "Acme" }) }),
});

const destinatarios = (execute: ReturnType<typeof setup>["execute"]) => execute.mock.calls.map(([datos]) => datos.usuarioId);

describe("CambioEstadoRamaListener", () => {
  const evento = {
    branchId: "rama-1",
    hito: { id: "h1", ramaId: "rama-1", date: "2026-12-21", status: "RRHH" } as Hito,
    estadoAnterior: "Enviado" as const,
    usuarioId: "p1",
    recruiterUsuarioId: "r1",
  };

  it.each([
    ["p1", ["r1"]],
    ["r1", ["p1"]],
  ])("a change made by %s notifies only the other party", async (autorId, esperados) => {
    const { execute, emitir, origenes } = setup();

    await new CambioEstadoRamaListener(origenes, emitir, makeLogger()).handleHitoCreated({ ...evento, autorId });

    expect(destinatarios(execute)).toEqual(esperados);
    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ tipo: "CAMBIO_ESTADO_RAMA", claveEvento: "h1", idOrigen: "rama-1" }));
  });

  it.each([
    ["a change of stage", "Enviado", { titulo: "Cambio de estado: Backend", mensaje: "La postulación a Acme pasó de Enviado a RRHH." }],
    ["a process that has just started", null, { titulo: "Nueva postulación: Backend", mensaje: "Un reclutador inició un proceso tuyo en Acme." }],
  ] as const)("words %s", async (_caso, estadoAnterior, texto) => {
    const { execute, emitir, origenes } = setup();

    await new CambioEstadoRamaListener(origenes, emitir, makeLogger()).handleHitoCreated({ ...evento, autorId: "r1", estadoAnterior });

    expect(execute).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ usuarioId: "p1", ...texto }));
  });

  it("notifies nobody when the Hito keeps the stage, or when the branch has no Recruiter", async () => {
    const { execute, emitir, origenes } = setup();
    const listener = new CambioEstadoRamaListener(origenes, emitir, makeLogger());

    await listener.handleHitoCreated({ ...evento, autorId: "p1", estadoAnterior: "RRHH" });
    await listener.handleHitoCreated({ ...evento, autorId: "p1", recruiterUsuarioId: null });

    expect(execute).not.toHaveBeenCalled();
  });

  it("notifies the other party of an archived branch", async () => {
    const { execute, emitir, origenes } = setup();

    await new CambioEstadoRamaListener(origenes, emitir, makeLogger()).handleBranchArchived({
      branch: { id: "rama-1" } as Application,
      hitoId: "h9",
      autorId: "r1",
      usuarioId: "p1",
      recruiterUsuarioId: "r1",
    });

    expect(destinatarios(execute)).toEqual(["p1"]);
    // One key per archiving, so that archiving the same branch again notifies again.
    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ claveEvento: "h9", idOrigen: "rama-1" }));
  });

  const reasignacion = { branchId: "rama-1", hitoId: "h10", autorId: "admin", usuarioId: "p1", recruiterUsuarioId: "r2", recruiterNombre: "Bruno Sosa" };

  it("tells the new Recruiter and the Postulante of a reassignment, and nobody else", async () => {
    const { execute, emitir, origenes } = setup();

    await new CambioEstadoRamaListener(origenes, emitir, makeLogger()).handleBranchReassigned(reasignacion);

    expect(destinatarios(execute)).toEqual(["r2", "p1"]);
    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({
        usuarioId: "r2",
        tipo: "CAMBIO_ESTADO_RAMA",
        claveEvento: "h10",
        idOrigen: "rama-1",
        titulo: "Te asignaron una postulación: Backend",
        mensaje: "Quedaste a cargo de una postulación a Acme.",
      }),
    );
    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({
        usuarioId: "p1",
        claveEvento: "h10",
        titulo: "Cambió tu reclutador: Backend",
        mensaje: "Bruno Sosa quedó a cargo de tu postulación a Acme.",
      }),
    );
  });

  it.each([
    ["both parties of a published branch", "r1", ["p1", "r1"]],
    ["only the Postulante of an external one", null, ["p1"]],
  ])("tells %s that it was reactivated", async (_caso, recruiterUsuarioId, esperados) => {
    const { execute, emitir, origenes } = setup();

    await new CambioEstadoRamaListener(origenes, emitir, makeLogger()).handleBranchReactivated({
      branchId: "rama-1",
      hitoId: "h11",
      autorId: "admin",
      usuarioId: "p1",
      recruiterUsuarioId,
    });

    expect(destinatarios(execute)).toEqual(esperados);
    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({ claveEvento: "h11", titulo: "Postulación reactivada: Backend", mensaje: "La postulación a Acme volvió a estar activa." }),
    );
  });

  it("notifies again when a reactivated branch is archived a second time", async () => {
    const { execute, emitir, origenes } = setup();
    const listener = new CambioEstadoRamaListener(origenes, emitir, makeLogger());
    const archivado = { branch: { id: "rama-1" } as Application, autorId: "r1", usuarioId: "p1", recruiterUsuarioId: "r1" };

    await listener.handleBranchArchived({ ...archivado, hitoId: "h9" });
    await listener.handleBranchReactivated({ branchId: "rama-1", hitoId: "h11", autorId: "admin", usuarioId: "p1", recruiterUsuarioId: "r1" });
    await listener.handleBranchArchived({ ...archivado, hitoId: "h12" });

    // A key of its own each time: (usuario, tipo, clave) is unique (invariant 24).
    const paraLaPostulante = execute.mock.calls.filter(([datos]) => datos.usuarioId === "p1").map(([datos]) => datos.claveEvento);
    expect(paraLaPostulante).toEqual(["h9", "h11", "h12"]);
  });

  it("keeps a failure away from the action that caused it", async () => {
    const { emitir, origenes } = setup(vi.fn().mockRejectedValue(new Error("boom")));

    await expect(new CambioEstadoRamaListener(origenes, emitir, makeLogger()).handleHitoCreated({ ...evento, autorId: "p1" })).resolves.toBeUndefined();
  });
});

describe("RecordatorioPendienteListener", () => {
  const evento = { ramaId: "rama-1", usuarioId: "p1", lastUpdated: "2026-12-14", diasInactividad: 7 };

  it.each([
    ["r1", "r1"],
    [null, "p1"],
  ])("with Recruiter %s it reminds %s, once per inactivity period", async (recruiterUsuarioId, esperado) => {
    const { execute, emitir, origenes } = setup();

    await new RecordatorioPendienteListener(origenes, emitir, makeLogger()).handle({ ...evento, recruiterUsuarioId });

    expect(execute).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ usuarioId: esperado, claveEvento: "rama-1:2026-12-14" }));
  });
});

describe("MensajeEnviadoListener", () => {
  it("notifies the recipient with the branch as origin", async () => {
    const { execute, emitir, origenes } = setup();

    await new MensajeEnviadoListener(origenes, emitir, makeLogger()).handle({ mensajeId: "m1", ramaId: "rama-1", autorId: "p1", destinatarioId: "r1" });

    expect(execute).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ usuarioId: "r1", claveEvento: "m1", tipoOrigen: "Chat", idOrigen: "rama-1" }));
  });
});

describe("EvaluacionListener", () => {
  const evento = { evaluacionId: "e1", ramaId: "rama-1", usuarioId: "p1", titulo: "Frontend semi senior", fechaLimite: new Date("2026-12-31T02:59:00Z") };

  it("tells the Postulante that they have a test to take, and until when", async () => {
    const { execute, emitir, origenes } = setup();

    await new EvaluacionListener(origenes, emitir, makeLogger()).handleAsignada(evento);

    expect(execute).toHaveBeenCalledExactlyOnceWith({
      usuarioId: "p1",
      tipo: "EVALUACION_PENDIENTE",
      tipoOrigen: "Evaluacion",
      idOrigen: "e1",
      claveEvento: "e1:asignada",
      titulo: "Tenés un test para rendir: Backend",
      mensaje: 'Acme te asignó "Frontend semi senior". Tenés tiempo hasta el 30/12/2026, 23:59.',
    });
  });

  it("reminds the Postulante of the deadline, apart from the notice of the assignment", async () => {
    const { execute, emitir, origenes } = setup();

    await new EvaluacionListener(origenes, emitir, makeLogger()).handlePorVencer(evento);

    expect(execute).toHaveBeenCalledExactlyOnceWith({
      usuarioId: "p1",
      tipo: "EVALUACION_PENDIENTE",
      tipoOrigen: "Evaluacion",
      idOrigen: "e1",
      claveEvento: "e1:recordatorio",
      titulo: "Tu test vence pronto: Backend",
      mensaje: 'Tenés tiempo hasta el 30/12/2026, 23:59 para rendir "Frontend semi senior" de Acme.',
    });
  });

  it("tells the Recruiter, and not the Postulante, that a test expired", async () => {
    const { execute, emitir, origenes } = setup();

    await new EvaluacionListener(origenes, emitir, makeLogger()).handleVencida({
      evaluacionId: "e1",
      ramaId: "rama-1",
      recruiterUsuarioId: "r1",
      postulante: "Ana Pérez",
      titulo: "Frontend semi senior",
    });

    expect(execute).toHaveBeenCalledExactlyOnceWith({
      usuarioId: "r1",
      tipo: "RESULTADO_EVALUACION",
      tipoOrigen: "Evaluacion",
      idOrigen: "e1",
      claveEvento: "e1:vencida",
      titulo: "Test vencido: Backend",
      mensaje: 'Ana Pérez no inició "Frontend semi senior" a tiempo.',
    });
  });

  const corregida = {
    evaluacionId: "e1",
    ramaId: "rama-1",
    usuarioId: "p1",
    recruiterUsuarioId: "r1",
    evaluadorId: null,
    postulante: "Ana Pérez",
    puesto: "Backend",
    titulo: "Frontend semi senior",
    aprobada: true,
    puntajeObtenido: 80,
    puntajeMaximo: 100,
  };
  const comun = { tipo: "RESULTADO_EVALUACION", tipoOrigen: "Evaluacion", idOrigen: "e1", claveEvento: "e1:corregida" };

  it("tells the Recruiter that a delivered test has code to score", async () => {
    const { execute, emitir, origenes } = setup();

    await new EvaluacionListener(origenes, emitir, makeLogger()).handlePorCorregir(corregida);

    expect(execute).toHaveBeenCalledExactlyOnceWith({
      usuarioId: "r1",
      tipo: "EVALUACION_PENDIENTE",
      tipoOrigen: "Evaluacion",
      idOrigen: "e1",
      claveEvento: "e1:por-corregir",
      titulo: "Tenés un test para corregir: Backend",
      mensaje: 'Ana Pérez entregó "Frontend semi senior" y hay ítems de código para puntuar.',
    });
  });

  it("tells both parties of a verdict the application issued", async () => {
    const { execute, emitir, origenes } = setup();

    await new EvaluacionListener(origenes, emitir, makeLogger()).handleCorregida(corregida);

    expect(execute.mock.calls.map(([datos]) => datos)).toEqual([
      { ...comun, usuarioId: "p1", titulo: "Resultado de tu test: Backend", mensaje: 'Aprobaste "Frontend semi senior" con 80 de 100 puntos.' },
      { ...comun, usuarioId: "r1", titulo: "Test corregido: Backend", mensaje: 'Ana Pérez aprobó "Frontend semi senior" con 80 de 100 puntos.' },
    ]);
  });

  it("tells the Recruiter no result when a person issued it", async () => {
    const { execute, emitir, origenes } = setup();

    await new EvaluacionListener(origenes, emitir, makeLogger()).handleCorregida({ ...corregida, evaluadorId: "r1", aprobada: false });

    expect(execute).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ usuarioId: "p1", mensaje: 'No aprobaste "Frontend semi senior" con 80 de 100 puntos.' }));
  });

  it("keeps a failure away from the assignment that caused it", async () => {
    const { emitir, origenes } = setup(vi.fn().mockRejectedValue(new Error("boom")));

    await expect(new EvaluacionListener(origenes, emitir, makeLogger()).handleAsignada(evento)).resolves.toBeUndefined();
  });
});

describe("PersonaCreatedListener", () => {
  it("stores the defaults of the new account's role", async () => {
    const preferencias = makePreferenciaRepository();

    await new PersonaCreatedListener(preferencias, makeLogger()).handle({ usuarioId: "r1", tipo: "recruiter" });

    expect(vi.mocked(preferencias.guardar).mock.calls[0]?.[1]).toHaveLength(5);
  });
});
