import { vi } from "vitest";
import { Suscripcion, type SuscripcionProps } from "../../src/modules/publicaciones/domain/suscripcion";
import type { SuscripcionRepository } from "../../src/modules/publicaciones/domain/suscripcion.repository";
import { Vacante, type VacanteProps } from "../../src/modules/publicaciones/domain/vacante";
import type { VacanteRepository } from "../../src/modules/publicaciones/domain/vacante.repository";
import { hoyArgentina } from "../../src/shared/time/fecha-argentina";

/** A complete Publicada vacancy, unless overridden, as read on `hoy`. */
export const makeVacante = (overrides: Partial<VacanteProps> = {}, hoy: string = hoyArgentina()) =>
  Vacante.hidratar(
    {
      id: "vacante-1",
      recruiterUsuarioId: "recruiter-1",
      titulo: "Backend Engineer",
      empresa: "Acme",
      empresaId: "empresa-1",
      descripcion: "API en Node.js",
      tecnologias: ["Node.js", "PostgreSQL"],
      rangoSalarial: "No especificado",
      modalidad: "Remoto",
      seniority: "Senior",
      estado: "Publicada",
      fechaPublicacion: new Date("2026-12-01T12:00:00Z"),
      fechaVencimiento: "2099-01-01",
      fechaCierre: null,
      ...overrides,
    },
    hoy,
  );

export const makeSuscripcion = (overrides: Partial<SuscripcionProps> = {}) =>
  new Suscripcion({
    id: "suscripcion-1",
    usuarioId: "postulante-1",
    tecnologias: ["Node.js"],
    modalidad: null,
    seniority: null,
    estado: "Activa",
    fechaCreacion: new Date("2026-11-01T12:00:00Z"),
    ...overrides,
  });

/** A `VacanteRepository` whose every method is a `vi.fn()`, optionally overridden. */
export const makeVacanteRepository = (overrides: Partial<VacanteRepository> = {}): VacanteRepository => ({
  listarPorRecruiter: vi.fn().mockResolvedValue([]),
  buscarPropia: vi.fn().mockResolvedValue(null),
  buscarPorId: vi.fn().mockResolvedValue(null),
  agregar: vi.fn().mockResolvedValue(undefined),
  guardar: vi.fn().mockResolvedValue(true),
  descartar: vi.fn().mockResolvedValue(true),
  contarRamasActivas: vi.fn().mockResolvedValue(0),
  buscarRamaVigente: vi.fn().mockResolvedValue(null),
  contarPublicadas: vi.fn().mockResolvedValue(0),
  listarPublicadas: vi.fn().mockResolvedValue([]),
  expirar: vi.fn().mockResolvedValue(0),
  listarSinNotificar: vi.fn().mockResolvedValue([]),
  marcarNotificada: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});

/** A `SuscripcionRepository` whose `modificar` works on the given alerts, in memory. */
export const makeSuscripcionRepository = (existentes: Suscripcion[], overrides: Partial<SuscripcionRepository> = {}): SuscripcionRepository => ({
  listar: vi.fn().mockResolvedValue([]),
  modificar: vi.fn(async (_usuarioId, cambio) => cambio(existentes)),
  eliminar: vi.fn().mockResolvedValue(true),
  contarPostulantes: vi.fn().mockResolvedValue(0),
  buscarCoincidentes: vi.fn().mockResolvedValue([]),
  registrarCoincidencias: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});
