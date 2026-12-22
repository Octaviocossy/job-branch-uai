import { vi } from "vitest";
import { Notificacion, type NotificacionProps, type NuevaNotificacion } from "../../src/modules/notificaciones/domain/notificacion";
import type { NotificacionRepository } from "../../src/modules/notificaciones/domain/notificacion.repository";
import type { OrigenNotificacionRepository } from "../../src/modules/notificaciones/domain/origen-notificacion.repository";
import type { PreferenciaRepository } from "../../src/modules/notificaciones/domain/preferencia.repository";

export const NUEVA_NOTIFICACION: NuevaNotificacion = {
  usuarioId: "postulante-1",
  tipo: "NUEVA_VACANTE",
  titulo: "Nueva vacante: Backend Engineer",
  mensaje: "Acme · Senior · Remoto · Node.js",
  tipoOrigen: "Vacante",
  idOrigen: "vacante-1",
  claveEvento: "vacante-1",
};

export const makeNotificacion = (overrides: Partial<NotificacionProps> = {}) =>
  new Notificacion({ ...NUEVA_NOTIFICACION, id: "notificacion-1", fechaEmision: new Date("2026-12-21T12:00:00Z"), fechaLectura: null, estado: "Entregada", ...overrides });

/** A `NotificacionRepository` whose every method is a `vi.fn()`, optionally overridden. */
export const makeNotificacionRepository = (overrides: Partial<NotificacionRepository> = {}): NotificacionRepository => ({
  agregar: vi.fn().mockResolvedValue(true),
  guardar: vi.fn().mockResolvedValue(undefined),
  buscar: vi.fn().mockResolvedValue(null),
  listar: vi.fn().mockResolvedValue({ items: [], siguiente: null }),
  contarNoLeidas: vi.fn().mockResolvedValue(0),
  marcarTodasLeidas: vi.fn().mockResolvedValue(undefined),
  listarPendientes: vi.fn().mockResolvedValue([]),
  registrarEmail: vi.fn().mockResolvedValue(undefined),
  listarEmailsPendientes: vi.fn().mockResolvedValue([]),
  ...overrides,
});

export const makePreferenciaRepository = (overrides: Partial<PreferenciaRepository> = {}): PreferenciaRepository => ({
  buscarRol: vi.fn().mockResolvedValue("postulante"),
  listar: vi.fn().mockResolvedValue([]),
  guardar: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});

export const makeOrigenRepository = (overrides: Partial<OrigenNotificacionRepository> = {}): OrigenNotificacionRepository => ({
  sigueVigente: vi.fn().mockResolvedValue(true),
  esAccesiblePor: vi.fn().mockResolvedValue(true),
  describirRama: vi.fn().mockResolvedValue(null),
  mensajeLeido: vi.fn().mockResolvedValue(false),
  ...overrides,
});
