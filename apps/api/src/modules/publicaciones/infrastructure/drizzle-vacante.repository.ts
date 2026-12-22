import { Inject, Injectable } from "@nestjs/common";
import type { CriteriosBusqueda } from "@repo/models";
import { and, arrayOverlaps, count, desc, eq, gte, inArray, isNotNull, isNull, lt, notInArray, sql } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import { applications, empresas, usuarios, vacantes } from "../../../database/schema/index";
import { hoyArgentina } from "../../../shared/time/fecha-argentina";
import { TERMINAL_STATUSES } from "../../branches/domain/terminal-statuses";
import type { Vacante } from "../domain/vacante";
import type { VacanteConRamas, VacanteConRecruiter, VacanteParaPostular, VacanteRepository } from "../domain/vacante.repository";
import { vacanteDesdeFila } from "./vacante.mapper";

type Cliente = Pick<Database, "select" | "insert">;

const ramaActiva = and(eq(applications.archived, false), notInArray(applications.status, [...TERMINAL_STATUSES]));

@Injectable()
export class DrizzleVacanteRepository implements VacanteRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async listarPorRecruiter(recruiterUsuarioId: string): Promise<VacanteConRamas[]> {
    const hoy = hoyArgentina();
    const filas = await this.db
      .select({
        vacante: vacantes,
        empresa: empresas.nombre,
        ramas: count(applications.id),
        ramasActivas: sql<number>`count(${applications.id}) filter (where ${ramaActiva})`.mapWith(Number),
      })
      .from(vacantes)
      .leftJoin(empresas, eq(vacantes.empresaId, empresas.id))
      .leftJoin(applications, eq(applications.vacanteId, vacantes.id))
      .where(eq(vacantes.recruiterUsuarioId, recruiterUsuarioId))
      .groupBy(vacantes.id, empresas.nombre)
      .orderBy(desc(vacantes.fechaPublicacion), vacantes.titulo);

    return filas.map((fila) => ({ vacante: vacanteDesdeFila(fila.vacante, fila.empresa, hoy), ramas: fila.ramas, ramasActivas: fila.ramasActivas }));
  }

  async buscarPropia(id: string, recruiterUsuarioId: string): Promise<Vacante | null> {
    const [fila] = await this.db
      .select({ vacante: vacantes, empresa: empresas.nombre })
      .from(vacantes)
      .leftJoin(empresas, eq(vacantes.empresaId, empresas.id))
      .where(and(eq(vacantes.id, id), eq(vacantes.recruiterUsuarioId, recruiterUsuarioId)));

    return fila ? vacanteDesdeFila(fila.vacante, fila.empresa, hoyArgentina()) : null;
  }

  async buscarPorId(id: string): Promise<VacanteConRecruiter | null> {
    const [fila] = await this.db
      .select({ vacante: vacantes, empresa: empresas.nombre, recruiterNombre: usuarios.nombreCompleto })
      .from(vacantes)
      .innerJoin(usuarios, eq(vacantes.recruiterUsuarioId, usuarios.id))
      .leftJoin(empresas, eq(vacantes.empresaId, empresas.id))
      .where(eq(vacantes.id, id));

    return fila ? { vacante: vacanteDesdeFila(fila.vacante, fila.empresa, hoyArgentina()), recruiterNombre: fila.recruiterNombre } : null;
  }

  async agregar(vacante: Vacante): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.insert(vacantes).values({ id: vacante.id, recruiterUsuarioId: vacante.datos.recruiterUsuarioId, ...(await this.columnas(tx, vacante)) });
    });
  }

  async guardar(vacante: Vacante): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const actualizadas = await tx
        .update(vacantes)
        .set(await this.columnas(tx, vacante))
        .where(this.sinCambios(vacante))
        .returning({ id: vacantes.id });

      return actualizadas.length === 1;
    });
  }

  async descartar(vacante: Vacante): Promise<boolean> {
    const borradas = await this.db.delete(vacantes).where(this.sinCambios(vacante)).returning({ id: vacantes.id });

    return borradas.length === 1;
  }

  async contarRamasActivas(id: string): Promise<number> {
    const [fila] = await this.db
      .select({ total: count() })
      .from(applications)
      .where(and(eq(applications.vacanteId, id), ramaActiva));

    return fila?.total ?? 0;
  }

  async buscarRamaVigente(id: string, usuarioId: string): Promise<string | null> {
    const [rama] = await this.db
      .select({ id: applications.id })
      .from(applications)
      .where(and(eq(applications.vacanteId, id), eq(applications.usuarioId, usuarioId), eq(applications.archived, false)));

    return rama?.id ?? null;
  }

  async contarPublicadas(criterios: CriteriosBusqueda, hoy: string): Promise<number> {
    if (criterios.tecnologias.length === 0) {
      return 0;
    }

    const [fila] = await this.db.select({ total: count() }).from(vacantes).where(this.publicadas(criterios, hoy));

    return fila?.total ?? 0;
  }

  async listarPublicadas(criterios: CriteriosBusqueda, hoy: string, usuarioId: string): Promise<VacanteParaPostular[]> {
    // A user holds at most one non-archived Application per vacancy (invariant 17), so the last join repeats no row.
    const filas = await this.db
      .select({ vacante: vacantes, empresa: empresas.nombre, recruiterNombre: usuarios.nombreCompleto, ramaPropiaId: applications.id })
      .from(vacantes)
      .leftJoin(empresas, eq(vacantes.empresaId, empresas.id))
      .innerJoin(usuarios, eq(vacantes.recruiterUsuarioId, usuarios.id))
      .leftJoin(applications, and(eq(applications.vacanteId, vacantes.id), eq(applications.usuarioId, usuarioId), eq(applications.archived, false)))
      .where(this.publicadas(criterios, hoy))
      .orderBy(desc(vacantes.fechaPublicacion), vacantes.titulo);

    return filas.map((fila) => ({
      vacante: vacanteDesdeFila(fila.vacante, fila.empresa, hoy),
      recruiterNombre: fila.recruiterNombre,
      ramaPropiaId: fila.ramaPropiaId,
    }));
  }

  async expirar(hoy: string): Promise<number> {
    const vencidas = await this.db
      .update(vacantes)
      .set({ estado: "Vencida" })
      .where(and(inArray(vacantes.estado, ["Publicada", "Pausada"]), lt(vacantes.fechaVencimiento, hoy)))
      .returning({ id: vacantes.id });

    return vencidas.length;
  }

  async listarSinNotificar(): Promise<string[]> {
    const filas = await this.db
      .select({ id: vacantes.id })
      .from(vacantes)
      .where(and(eq(vacantes.estado, "Publicada"), isNotNull(vacantes.fechaPublicacion), isNull(vacantes.suscriptoresNotificadosEn)));

    return filas.map((fila) => fila.id);
  }

  async marcarNotificada(id: string): Promise<void> {
    await this.db.update(vacantes).set({ suscriptoresNotificadosEn: new Date() }).where(eq(vacantes.id, id));
  }

  /** Published, unexpired vacancies matching the criteria; no technology means any. */
  private publicadas({ tecnologias, modalidad, seniority }: CriteriosBusqueda, hoy: string) {
    return and(
      eq(vacantes.estado, "Publicada"),
      gte(vacantes.fechaVencimiento, hoy),
      tecnologias.length > 0 ? arrayOverlaps(vacantes.tecnologiasRequeridas, tecnologias) : undefined,
      modalidad && eq(vacantes.modalidad, modalidad),
      seniority && eq(vacantes.seniority, seniority),
    );
  }

  private sinCambios(vacante: Vacante) {
    return and(eq(vacantes.id, vacante.id), eq(vacantes.recruiterUsuarioId, vacante.datos.recruiterUsuarioId), eq(vacantes.estado, vacante.estadoPersistido));
  }

  private async columnas(cliente: Cliente, vacante: Vacante) {
    const { titulo, descripcion, tecnologias, rangoSalarial, estado, modalidad, seniority, fechaPublicacion, fechaVencimiento, fechaCierre } = vacante.datos;

    return {
      titulo,
      descripcion,
      tecnologiasRequeridas: [...tecnologias],
      rangoSalarial,
      empresaId: await this.resolverEmpresa(cliente, vacante),
      estado,
      modalidad,
      seniority,
      fechaPublicacion,
      fechaVencimiento,
      fechaCierre,
    };
  }

  private async resolverEmpresa(cliente: Cliente, vacante: Vacante): Promise<string | null> {
    const { empresa: nombre, empresaId } = vacante.datos;

    if (empresaId !== null || !nombre) {
      return empresaId;
    }

    const [existente] = await cliente.select({ id: empresas.id }).from(empresas).where(eq(empresas.nombre, nombre)).limit(1);

    if (existente) {
      return existente.id;
    }

    const [creada] = await cliente.insert(empresas).values({ nombre, industria: "No especificada" }).returning({ id: empresas.id });

    if (!creada) {
      throw new Error("Failed to create the empresa of a vacante");
    }

    return creada.id;
  }
}
