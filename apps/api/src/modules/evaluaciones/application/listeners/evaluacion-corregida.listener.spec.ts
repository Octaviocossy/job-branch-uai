import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { EvaluacionCorregidaEvent } from "../../domain/events/evaluacion-corregida.event";
import type { ConsolidarResultadosUseCase } from "../use-cases/consolidar-resultados.use-case";
import { EvaluacionCorregidaListener } from "./evaluacion-corregida.listener";

const listener = (execute = vi.fn().mockResolvedValue(undefined)) => {
  const logger = makeLogger();

  return { execute, logger, listener: new EvaluacionCorregidaListener({ execute } as unknown as ConsolidarResultadosUseCase, logger) };
};

const evento = { evaluacionId: "evaluacion-1" } as EvaluacionCorregidaEvent;

describe("EvaluacionCorregidaListener", () => {
  it("consolidates the results of the corrected evaluation", async () => {
    const { listener: corregida, execute } = listener();

    await corregida.handle(evento);

    expect(execute).toHaveBeenCalledExactlyOnceWith("evaluacion-1");
  });

  it("logs a failure instead of letting it reach whoever emitted the event", async () => {
    const { listener: corregida, logger } = listener(vi.fn().mockRejectedValue(new Error("down")));

    await expect(corregida.handle(evento)).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledOnce();
  });
});
