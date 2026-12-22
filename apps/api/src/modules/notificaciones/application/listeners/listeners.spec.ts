import type { Application, Hito } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import { makeOrigenRepository, makePreferenciaRepository } from "../../../../../test/setup/notificaciones-doubles";
import type { EmitirNotificacionUseCase } from "../use-cases/emitir-notificacion.use-case";
import { CambioEstadoRamaListener } from "./cambio-estado-rama.listener";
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

describe("PersonaCreatedListener", () => {
  it("stores the defaults of the new account's role", async () => {
    const preferencias = makePreferenciaRepository();

    await new PersonaCreatedListener(preferencias, makeLogger()).handle({ usuarioId: "r1", tipo: "recruiter" });

    expect(vi.mocked(preferencias.guardar).mock.calls[0]?.[1]).toHaveLength(4);
  });
});
