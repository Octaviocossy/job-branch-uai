import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { makeTestDb, truncateAll } from "../../../../test/setup/db";
import { NUEVA_NOTIFICACION } from "../../../../test/setup/notificaciones-doubles";
import { usuarios } from "../../../database/schema/index";
import { Notificacion } from "../domain/notificacion";
import { DrizzleNotificacionRepository } from "./drizzle-notificacion.repository";

const { pool, db } = makeTestDb();
const repo = new DrizzleNotificacionRepository(db);
const CONSULTA = { vista: "todas", limite: 2 } as const;
let usuarioId: string;

async function entregar(claveEvento: string, fecha: string) {
  const notificacion = Notificacion.emitir({ ...NUEVA_NOTIFICACION, usuarioId, idOrigen: crypto.randomUUID(), claveEvento }, new Date(fecha));
  await repo.agregar(notificacion);
  notificacion.entregar();
  await repo.guardar(notificacion);

  return notificacion;
}

beforeEach(async () => {
  await truncateAll(db);
  const [usuario] = await db.insert(usuarios).values({ email: "ana@jobbranch.dev", nombreCompleto: "Ana" }).returning();
  usuarioId = usuario?.id ?? "";
});

afterAll(async () => {
  await pool.end();
});

describe("DrizzleNotificacionRepository", () => {
  it("stores one notification when the same event arrives several times at once", async () => {
    const idOrigen = crypto.randomUUID();
    const intentos = await Promise.all([1, 2, 3].map(() => repo.agregar(Notificacion.emitir({ ...NUEVA_NOTIFICACION, usuarioId, idOrigen }))));

    expect(intentos.filter(Boolean)).toHaveLength(1);
  });

  it("pages through notifications of the same instant without skipping or repeating any", async () => {
    const mismaFecha = "2026-12-21T12:00:00Z";
    const creadas = await Promise.all(["a", "b", "c", "d", "e"].map((clave) => entregar(clave, mismaFecha)));
    const vistas: string[] = [];
    let antesDe: string | undefined;

    do {
      const pagina = await repo.listar(usuarioId, { ...CONSULTA, antesDe });
      vistas.push(...pagina.items.map(({ datos }) => datos.id));
      antesDe = pagina.siguiente ?? undefined;
    } while (antesDe);

    expect(vistas).toHaveLength(5);
    expect(new Set(vistas)).toEqual(new Set(creadas.map(({ datos }) => datos.id)));
  });

  it("shows each view its own notifications, and marks all as read", async () => {
    const archivada = await entregar("a", "2026-12-20T12:00:00Z");
    await entregar("b", "2026-12-21T12:00:00Z");
    archivada.archivar();
    await repo.guardar(archivada);

    expect(await repo.contarNoLeidas(usuarioId)).toBe(1);
    expect((await repo.listar(usuarioId, { ...CONSULTA, vista: "archivadas" })).items.map(({ datos }) => datos.id)).toEqual([archivada.datos.id]);

    await repo.marcarTodasLeidas(usuarioId, new Date());
    expect(await repo.contarNoLeidas(usuarioId)).toBe(0);
    expect((await repo.listar(usuarioId, { ...CONSULTA, vista: "no-leidas" })).items).toEqual([]);
    expect((await repo.listar(usuarioId, CONSULTA)).items).toHaveLength(1);
  });

  it("hands over an email only once it is due", async () => {
    const { datos } = await entregar("a", "2026-12-21T12:00:00Z");
    await repo.registrarEmail(datos.id, { estado: "Pendiente", intentos: 1, proximoEnvio: new Date("2026-12-21T12:15:00Z") });

    expect(await repo.listarEmailsPendientes(new Date("2026-12-21T12:14:00Z"), 10)).toEqual([]);
    expect(await repo.listarEmailsPendientes(new Date("2026-12-21T12:15:00Z"), 10)).toMatchObject([{ destinatario: "ana@jobbranch.dev", intentos: 1 }]);
  });
});
