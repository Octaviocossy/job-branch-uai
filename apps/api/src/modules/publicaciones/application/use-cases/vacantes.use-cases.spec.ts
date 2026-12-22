import type { EventEmitter2 } from "@nestjs/event-emitter";
import type { CriteriosBusqueda, GuardarVacanteInput } from "@repo/models";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import { makeVacante, makeVacanteRepository } from "../../../../../test/setup/publicaciones-doubles";
import { RamasActivasError, TransicionVacanteInvalidaError, VacanteNoEncontradaError } from "../../domain/errors/publicaciones.errors";
import { VACANTE_PUBLICADA_EVENT } from "../../domain/events/vacante-publicada.event";
import { ActualizarVacanteUseCase } from "./actualizar-vacante.use-case";
import { CerrarVacanteUseCase } from "./cerrar-vacante.use-case";
import { CrearVacanteUseCase } from "./crear-vacante.use-case";
import { DescartarVacanteUseCase } from "./descartar-vacante.use-case";
import { ListarVacantesUseCase } from "./listar-vacantes.use-case";
import { PausarVacanteUseCase } from "./pausar-vacante.use-case";
import { RenovarVacanteUseCase } from "./renovar-vacante.use-case";
import { VerVacanteUseCase } from "./ver-vacante.use-case";

const makeEmitter = () => ({ emit: vi.fn() }) as unknown as EventEmitter2;

const COMPLETA: GuardarVacanteInput = {
  publicar: true,
  titulo: "Backend Engineer",
  empresa: "Acme",
  descripcion: "API en Node.js",
  tecnologias: ["Node.js"],
  modalidad: "Remoto",
  seniority: "Senior",
  fechaVencimiento: "2099-01-01",
};

describe("CrearVacanteUseCase", () => {
  it("saves a draft without notifying anyone", async () => {
    const repo = makeVacanteRepository();
    const emitter = makeEmitter();

    const creada = await new CrearVacanteUseCase(repo, makeLogger(), emitter).execute("r1", { publicar: false, titulo: "Borrador" });

    expect(creada).toMatchObject({ estado: "Borrador", recruiterUsuarioId: "r1", fechaPublicacion: null });
    expect(emitter.emit).not.toHaveBeenCalled();
  });

  it("publishes, and announces it only once stored", async () => {
    const emitter = makeEmitter();
    const repo = makeVacanteRepository({ agregar: vi.fn(async () => expect(emitter.emit).not.toHaveBeenCalled()) });

    const creada = await new CrearVacanteUseCase(repo, makeLogger(), emitter).execute("r1", COMPLETA);

    expect(creada.estado).toBe("Publicada");
    expect(emitter.emit).toHaveBeenCalledExactlyOnceWith(VACANTE_PUBLICADA_EVENT, { vacanteId: creada.id });
  });
});

describe("ActualizarVacanteUseCase", () => {
  it("publishes a draft and announces it", async () => {
    const repo = makeVacanteRepository({ buscarPropia: vi.fn().mockResolvedValue(makeVacante({ id: "v1", estado: "Borrador" })) });
    const emitter = makeEmitter();

    await new ActualizarVacanteUseCase(repo, makeLogger(), emitter).execute("v1", "r1", COMPLETA);

    expect(emitter.emit).toHaveBeenCalledExactlyOnceWith(VACANTE_PUBLICADA_EVENT, { vacanteId: "v1" });
  });

  it("announces nothing when another request published it first", async () => {
    const repo = makeVacanteRepository({
      buscarPropia: vi
        .fn()
        .mockResolvedValueOnce(makeVacante({ estado: "Borrador" }))
        .mockResolvedValueOnce(makeVacante({ estado: "Publicada" })),
      guardar: vi.fn().mockResolvedValue(false),
    });
    const emitter = makeEmitter();

    await expect(new ActualizarVacanteUseCase(repo, makeLogger(), emitter).execute("v1", "r1", COMPLETA)).rejects.toThrow(TransicionVacanteInvalidaError);
    expect(emitter.emit).not.toHaveBeenCalled();
  });

  it("does not edit a published vacancy", async () => {
    const repo = makeVacanteRepository({ buscarPropia: vi.fn().mockResolvedValue(makeVacante({ estado: "Publicada" })) });

    await expect(new ActualizarVacanteUseCase(repo, makeLogger(), makeEmitter()).execute("v1", "r1", { publicar: false, titulo: "Otro" })).rejects.toThrow(
      TransicionVacanteInvalidaError,
    );
    expect(repo.guardar).not.toHaveBeenCalled();
  });
});

describe("PausarVacanteUseCase", () => {
  it("does not find a vacancy of another Recruiter", async () => {
    const repo = makeVacanteRepository({ buscarPropia: vi.fn().mockResolvedValue(null) });

    await expect(new PausarVacanteUseCase(repo, makeLogger()).execute("v1", "r2")).rejects.toThrow(VacanteNoEncontradaError);
    expect(repo.buscarPropia).toHaveBeenCalledWith("v1", "r2");
  });
});

describe("RenovarVacanteUseCase", () => {
  it("republishes an expired vacancy whose row the job has not updated yet", async () => {
    const vencida = makeVacante({ estado: "Publicada", fechaVencimiento: "2020-01-01" });
    const repo = makeVacanteRepository({ buscarPropia: vi.fn().mockResolvedValue(vencida) });

    const renovada = await new RenovarVacanteUseCase(repo, makeLogger()).execute("v1", "r1", { fechaVencimiento: "2099-01-01" });

    expect(renovada).toMatchObject({ estado: "Publicada", fechaVencimiento: "2099-01-01" });
    expect(repo.guardar).toHaveBeenCalledWith(expect.objectContaining({ estadoPersistido: "Publicada" }));
  });
});

describe("CerrarVacanteUseCase", () => {
  const conRamas = () => makeVacanteRepository({ buscarPropia: vi.fn().mockResolvedValue(makeVacante({ estado: "Publicada" })), contarRamasActivas: vi.fn().mockResolvedValue(3) });

  it("asks for confirmation, saying how many Applications are active", async () => {
    const repo = conRamas();

    await expect(new CerrarVacanteUseCase(repo, makeLogger()).execute("v1", "r1", { confirmar: false })).rejects.toThrow(RamasActivasError);
    expect(repo.guardar).not.toHaveBeenCalled();
  });

  it("closes once confirmed", async () => {
    const cerrada = await new CerrarVacanteUseCase(conRamas(), makeLogger()).execute("v1", "r1", { confirmar: true });

    expect(cerrada.estado).toBe("Cerrada");
    expect(cerrada.fechaCierre).not.toBeNull();
  });
});

describe("DescartarVacanteUseCase", () => {
  it("deletes a draft and refuses anything else", async () => {
    const borrador = makeVacanteRepository({ buscarPropia: vi.fn().mockResolvedValue(makeVacante({ estado: "Borrador" })) });
    const publicada = makeVacanteRepository({ buscarPropia: vi.fn().mockResolvedValue(makeVacante({ estado: "Publicada" })) });

    await new DescartarVacanteUseCase(borrador, makeLogger()).execute("v1", "r1");
    expect(borrador.descartar).toHaveBeenCalledOnce();

    await expect(new DescartarVacanteUseCase(publicada, makeLogger()).execute("v1", "r1")).rejects.toThrow(TransicionVacanteInvalidaError);
    expect(publicada.descartar).not.toHaveBeenCalled();
  });
});

describe("ListarVacantesUseCase", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("asks for the criteria, today in Argentina and the caller, and maps what comes back", async () => {
    // 01:00 UTC on the 22nd is still the 21st in Argentina.
    vi.useFakeTimers({ now: new Date("2026-12-22T01:00:00Z") });
    const vacante = makeVacante({ id: "v1", empresa: "Acme" });
    const listarPublicadas = vi.fn().mockResolvedValue([{ vacante, recruiterNombre: "Rita", ramaPropiaId: "rama-1" }]);
    const criterios: CriteriosBusqueda = { tecnologias: ["Node.js"], modalidad: "Remoto" };

    const resultado = await new ListarVacantesUseCase(makeVacanteRepository({ listarPublicadas }), makeLogger()).execute(criterios, "p1");

    expect(listarPublicadas).toHaveBeenCalledExactlyOnceWith(criterios, "2026-12-21", "p1");
    expect(resultado).toEqual({ items: [{ ...vacante.toModel(), empresa: "Acme", recruiterNombre: "Rita", ramaPropiaId: "rama-1" }] });
  });
});

describe("VerVacanteUseCase", () => {
  const conEstado = (estado: "Borrador" | "Publicada") =>
    new VerVacanteUseCase(
      makeVacanteRepository({ buscarPorId: vi.fn().mockResolvedValue({ vacante: makeVacante({ estado, recruiterUsuarioId: "r1" }), recruiterNombre: "Rita" }) }),
      makeLogger(),
    );

  it("shows a published vacancy to anyone and says whether it takes applications", async () => {
    await expect(conEstado("Publicada").execute("v1", "p1")).resolves.toMatchObject({ recruiterNombre: "Rita", admiteRamas: true, ramaPropiaId: null });
  });

  it("hides a draft from everyone but its Recruiter", async () => {
    await expect(conEstado("Borrador").execute("v1", "p1")).rejects.toThrow(VacanteNoEncontradaError);
    await expect(conEstado("Borrador").execute("v1", "r1")).resolves.toMatchObject({ estado: "Borrador", admiteRamas: false });
  });
});
