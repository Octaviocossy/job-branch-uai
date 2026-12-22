import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { makeTestDb, truncateAll } from "../../../../test/setup/db";
import { applications, cvVersions, empresas, usuarios, vacantes } from "../../../database/schema/index";
import { DrizzleChatRepository } from "./drizzle-chat.repository";

describe("DrizzleChatRepository", () => {
  const { pool, db } = makeTestDb();
  const repo = new DrizzleChatRepository(db);

  async function first<T>(insert: Promise<T[]>): Promise<T> {
    const [row] = await insert;

    if (!row) {
      throw new Error("insert returned no row");
    }

    return row;
  }

  const crearUsuario = async (nombre: string) =>
    (
      await first(
        db
          .insert(usuarios)
          .values({ email: `${nombre}@example.com`, nombreCompleto: nombre })
          .returning(),
      )
    ).id;

  let postulante: string;
  let recruiter: string;
  let ajeno: string;
  let conRecruiter: string;
  let sinRecruiter: string;

  beforeEach(async () => {
    await truncateAll(db);
    postulante = await crearUsuario("postulante");
    recruiter = await crearUsuario("recruiter");
    ajeno = await crearUsuario("ajeno");

    const empresa = await first(db.insert(empresas).values({ nombre: "Empresa", industria: "Software" }).returning());
    const vacante = await first(db.insert(vacantes).values({ titulo: "Dev", descripcion: "Dev", rangoSalarial: "1-2", empresaId: empresa.id }).returning());
    const cv = await first(db.insert(cvVersions).values({ usuarioId: postulante, name: "CV", focus: "Full", estado: "disponible" }).returning());
    const crearApplication = async (recruiterUsuarioId: string | null) =>
      (
        await first(
          db
            .insert(applications)
            .values({
              usuarioId: postulante,
              recruiterUsuarioId,
              vacanteId: vacante.id,
              cvVersionId: cv.id,
              status: "Enviado",
              appliedDate: "2026-12-01",
              lastUpdated: "2026-12-01",
            })
            .returning(),
        )
      ).id;

    conRecruiter = await crearApplication(recruiter);
    sinRecruiter = await crearApplication(null);
  });

  afterAll(async () => {
    await truncateAll(db);
    await pool.end();
  });

  it("counts the Postulante and the Responsible Recruiter as the parties, and nobody else", async () => {
    expect(await repo.isParty(conRecruiter, postulante)).toBe(true);
    expect(await repo.isParty(conRecruiter, recruiter)).toBe(true);
    expect(await repo.isParty(conRecruiter, ajeno)).toBe(false);
  });

  it("leaves only the Postulante when the Application has no Responsible Recruiter", async () => {
    expect(await repo.isParty(sinRecruiter, postulante)).toBe(true);
    expect(await repo.isParty(sinRecruiter, recruiter)).toBe(false);
  });

  it("neither lists nor sends for a stranger", async () => {
    expect(await repo.listMessages(conRecruiter, ajeno)).toBeNull();
    expect(await repo.sendMessage(conRecruiter, ajeno, { contenido: "hola" })).toBeNull();
    expect(await repo.listMessages(conRecruiter, postulante)).toEqual([]);
  });

  it("lists to one party what the other sent", async () => {
    const enviado = await repo.sendMessage(conRecruiter, postulante, { contenido: "hola" });

    const recibidos = await repo.listMessages(conRecruiter, recruiter);

    expect(recibidos).toHaveLength(1);
    expect(recibidos?.[0]).toMatchObject({ id: enviado?.message.id, usuarioId: postulante, contenido: "hola" });
  });

  it("names the other party as the recipient, and nobody when there is no Responsible Recruiter", async () => {
    expect((await repo.sendMessage(conRecruiter, postulante, { contenido: "hola" }))?.destinatarioId).toBe(recruiter);
    expect((await repo.sendMessage(conRecruiter, recruiter, { contenido: "hola" }))?.destinatarioId).toBe(postulante);
    expect((await repo.sendMessage(sinRecruiter, postulante, { contenido: "hola" }))?.destinatarioId).toBeNull();
  });
});
