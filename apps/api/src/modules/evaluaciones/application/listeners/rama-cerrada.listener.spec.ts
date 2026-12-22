import type { ApplicationStatus } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { BranchArchivedEvent } from "../../../branches/domain/events/branch-archived.event";
import type { HitoCreatedEvent } from "../../../branches/domain/events/hito-created.event";
import type { CerrarEvaluacionesDeRamaUseCase } from "../use-cases/cerrar-evaluaciones-de-rama.use-case";
import { RamaCerradaListener } from "./rama-cerrada.listener";

const listener = (execute = vi.fn().mockResolvedValue(undefined)) => {
  const logger = makeLogger();

  return { execute, logger, listener: new RamaCerradaListener({ execute } as unknown as CerrarEvaluacionesDeRamaUseCase, logger) };
};

const hito = (status: ApplicationStatus) => ({ branchId: "rama-1", hito: { status } }) as HitoCreatedEvent;

describe("RamaCerradaListener", () => {
  it("cancels the evaluations of an archived branch", async () => {
    const { listener: rama, execute } = listener();

    await rama.handleBranchArchived({ branch: { id: "rama-1" } } as BranchArchivedEvent);

    expect(execute).toHaveBeenCalledExactlyOnceWith("rama-1");
  });

  it.each<ApplicationStatus>(["Oferta", "Rechazado"])("cancels them when a Hito takes the branch to %s", async (status) => {
    const { listener: rama, execute } = listener();

    await rama.handleHitoCreated(hito(status));

    expect(execute).toHaveBeenCalledExactlyOnceWith("rama-1");
  });

  it.each<ApplicationStatus>(["Enviado", "RRHH", "Entrevista Técnica"])("closes nothing for a Hito that leaves the branch in %s", async (status) => {
    const { listener: rama, execute } = listener();

    await rama.handleHitoCreated(hito(status));

    expect(execute).not.toHaveBeenCalled();
  });

  it("logs a failure instead of letting it reach whoever emitted the event", async () => {
    const { listener: rama, logger } = listener(vi.fn().mockRejectedValue(new Error("down")));

    await expect(rama.handleHitoCreated(hito("Oferta"))).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledOnce();
  });
});
