import type { NotificacionEstado } from "@repo/models";
import { describe, expect, it } from "vitest";
import { makeNotificacion } from "../../../../test/setup/notificaciones-doubles";
import type { Notificacion } from "./notificacion";

const AHORA = new Date("2026-12-21T12:00:00Z");
const ESTADOS: NotificacionEstado[] = ["Pendiente", "Entregada", "Leída", "Archivada", "Cancelada"];

const TRANSICIONES: [string, (n: Notificacion) => void, NotificacionEstado[], NotificacionEstado][] = [
  ["entregar", (n) => n.entregar(), ["Pendiente"], "Entregada"],
  ["cancelar", (n) => n.cancelar(), ["Pendiente"], "Cancelada"],
  ["marcarLeida", (n) => n.marcarLeida(AHORA), ["Entregada"], "Leída"],
  ["marcarNoLeida", (n) => n.marcarNoLeida(), ["Leída"], "Entregada"],
  ["archivar", (n) => n.archivar(), ["Entregada", "Leída"], "Archivada"],
];

describe("Notificacion", () => {
  for (const [nombre, ejecutar, desde, hacia] of TRANSICIONES) {
    it.each(ESTADOS)(`${nombre} from %s follows the state machine`, (estado) => {
      const notificacion = makeNotificacion({ estado });

      ejecutar(notificacion);

      expect(notificacion.datos.estado).toBe(desde.includes(estado) ? hacia : estado);
    });
  }

  it("records when it was read, and forgets it when marked unread", () => {
    const notificacion = makeNotificacion({ estado: "Entregada" });

    notificacion.marcarLeida(AHORA);
    expect(notificacion.datos.fechaLectura).toEqual(AHORA);

    notificacion.marcarNoLeida();
    expect(notificacion.datos.fechaLectura).toBeNull();
  });
});
