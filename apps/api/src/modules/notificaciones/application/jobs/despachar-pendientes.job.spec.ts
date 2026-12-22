import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { EnviarEmailsPendientesUseCase } from "../use-cases/enviar-emails-pendientes.use-case";
import type { ReanudarDespachosUseCase } from "../use-cases/reanudar-despachos.use-case";
import { DespacharPendientesJob } from "./despachar-pendientes.job";

const makeJob = (reanudar: () => Promise<void>, enviar: () => Promise<void>) =>
  new DespacharPendientesJob({ execute: reanudar } as unknown as ReanudarDespachosUseCase, { execute: enviar } as unknown as EnviarEmailsPendientesUseCase, makeLogger());

describe("DespacharPendientesJob", () => {
  it("does not start again while the previous run is still sending", async () => {
    let terminar = () => {};
    const enviar = vi.fn(() => new Promise<void>((resolve) => (terminar = resolve)));
    const job = makeJob(vi.fn().mockResolvedValue(undefined), enviar);

    const primera = job.ejecutar();
    await vi.waitFor(() => expect(enviar).toHaveBeenCalled());
    await job.ejecutar();
    expect(enviar).toHaveBeenCalledOnce();

    terminar();
    await primera;
    const segunda = job.ejecutar();
    await vi.waitFor(() => expect(enviar).toHaveBeenCalledTimes(2));
    terminar();
    await segunda;
  });

  it("still sends the emails when resuming dispatches fails", async () => {
    const enviar = vi.fn().mockResolvedValue(undefined);

    await makeJob(vi.fn().mockRejectedValue(new Error("boom")), enviar).ejecutar();

    expect(enviar).toHaveBeenCalledOnce();
  });
});
