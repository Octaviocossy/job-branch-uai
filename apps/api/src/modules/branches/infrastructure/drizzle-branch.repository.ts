import { Inject, Injectable } from "@nestjs/common";
import type {
  Application,
  ApplicationStatus,
  CloneApplicationInput,
  CreateApplicationInput,
  CreateFeedbackInput,
  CreateHitoInput,
  CvVersionEstado,
  Feedback,
  Hito,
  Parte,
  Recruiter,
} from "@repo/models";
import { and, asc, desc, eq, inArray, isNull, or } from "drizzle-orm";
import type { NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import { alias, type PgDatabase } from "drizzle-orm/pg-core";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import type * as schema from "../../../database/schema/index";
import { applications, cvVersions, empresas, feedback as feedbackTable, hitos, usuarios, vacantes } from "../../../database/schema/index";
import { hoyArgentina } from "../../../shared/time/fecha-argentina";
import type { Vacante } from "../../publicaciones/domain/vacante";
import { vacanteDesdeFila } from "../../publicaciones/infrastructure/vacante.mapper";
import type { AddHitoResult, ArchiveResult, BranchRepository, FindAllByUserOptions } from "../domain/branch.repository";
import { CvNoDisponibleError, DestinoDeClonInvalidoError, SinPerfilSalidaError, VacanteInexistenteError } from "../domain/errors/postulacion.errors";
import { esCvUtilizable, validarPostulacion } from "../domain/postulacion";

/** Accepted by both `this.db` and a `db.transaction(tx => ...)` callback's `tx`, so writes that must be atomic can share one client. */
type DbClient = PgDatabase<NodePgQueryResultHKT, typeof schema>;

// An Application joins `usuarios` twice: once for each of its parties.
const postulantes = alias(usuarios, "postulante");
const responsables = alias(usuarios, "responsable");

const branchColumns = {
  id: applications.id,
  usuarioId: applications.usuarioId,
  vacanteId: applications.vacanteId,
  cvVersionId: applications.cvVersionId,
  status: applications.status,
  appliedDate: applications.appliedDate,
  lastUpdated: applications.lastUpdated,
  postulanteNombre: postulantes.nombreCompleto,
  postulanteEmail: postulantes.email,
  recruiterUsuarioId: applications.recruiterUsuarioId,
  responsableNombre: responsables.nombreCompleto,
  responsableEmail: responsables.email,
  recruiterName: applications.recruiterName,
  recruiterLinkedin: applications.recruiterLinkedin,
  recruiterEmail: applications.recruiterEmail,
  techStack: applications.techStack,
  notes: applications.notes,
  salary: applications.salary,
  location: applications.location,
  source: applications.source,
  archived: applications.archived,
  company: empresas.nombre,
  role: vacantes.titulo,
  cvVersionName: cvVersions.name,
};

interface BranchRow {
  id: string;
  usuarioId: string;
  vacanteId: string;
  cvVersionId: string;
  status: string;
  appliedDate: string;
  lastUpdated: string;
  postulanteNombre: string;
  postulanteEmail: string;
  recruiterUsuarioId: string | null;
  responsableNombre: string | null;
  responsableEmail: string | null;
  recruiterName: string | null;
  recruiterLinkedin: string | null;
  recruiterEmail: string | null;
  techStack: string[];
  notes: string | null;
  salary: string | null;
  location: string | null;
  source: string | null;
  archived: boolean;
  company: string;
  role: string;
  cvVersionName: string;
}

interface NuevaRamaPublicada {
  postulanteId: string;
  vacanteId: string;
  cvVersionId: string;
  autorId: string;
  /** When a Recruiter opens the branch, the account that has to have published the vacancy. */
  exigirPublicador?: string;
}

interface RamaAbierta {
  rama: typeof applications.$inferSelect;
  hito: typeof hitos.$inferSelect;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

@Injectable()
export class DrizzleBranchRepository implements BranchRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}
  /** Who may read: both parties of the branch. */
  private visibleTo(userId: string) {
    return or(eq(applications.usuarioId, userId), eq(applications.recruiterUsuarioId, userId));
  }

  /** Who may write: the responsible Recruiter, or the Postulante of a branch that has none (invariant 26). */
  private gestionadaPor(userId: string) {
    return or(eq(applications.recruiterUsuarioId, userId), and(isNull(applications.recruiterUsuarioId), eq(applications.usuarioId, userId)));
  }

  private branchQuery(db: DbClient) {
    return db
      .select(branchColumns)
      .from(applications)
      .innerJoin(vacantes, eq(applications.vacanteId, vacantes.id))
      .innerJoin(empresas, eq(vacantes.empresaId, empresas.id))
      .innerJoin(cvVersions, eq(applications.cvVersionId, cvVersions.id))
      .innerJoin(postulantes, eq(applications.usuarioId, postulantes.id))
      .leftJoin(responsables, eq(applications.recruiterUsuarioId, responsables.id));
  }

  async findAllByUser(userId: string, options?: FindAllByUserOptions): Promise<Application[]> {
    const rows = await this.branchQuery(this.db)
      .where(and(this.visibleTo(userId), options?.archived === undefined ? undefined : eq(applications.archived, options.archived)))
      .orderBy(desc(applications.lastUpdated));

    const timelines = await this.timelinesByBranchId(this.db, rows, userId);

    return rows.map((row) => this.toApplication(row, timelines.get(row.id) ?? [], userId));
  }

  findById(id: string, userId: string): Promise<Application | null> {
    return this.loadById(this.db, id, userId);
  }

  async create(userId: string, input: CreateApplicationInput): Promise<Application> {
    return this.db.transaction(async (tx) => {
      await this.exigirCvUtilizable(tx, userId, input.cvVersionId);

      const empresa = await this.findOrCreateEmpresa(tx, input.company);
      const vacante = await this.crearVacanteExterna(tx, {
        empresaId: empresa.id,
        company: input.company,
        role: input.role,
        techStack: input.techStack,
        salary: input.salary,
      });

      const { rama } = await this.insertarRama(
        tx,
        {
          usuarioId: userId,
          vacanteId: vacante.id,
          cvVersionId: input.cvVersionId,
          status: input.status,
          appliedDate: input.appliedDate,
          lastUpdated: input.appliedDate,
          recruiterName: input.recruiter?.name,
          recruiterLinkedin: input.recruiter?.linkedin,
          recruiterEmail: input.recruiter?.email,
          techStack: [...input.techStack],
          notes: input.notes,
          salary: input.salary,
          location: input.location,
          source: input.source,
        },
        userId,
      );

      return this.exigirRama(tx, rama.id, userId);
    });
  }

  async crearDesdeVacante(userId: string, vacanteId: string, cvVersionId: string): Promise<Application> {
    return this.db.transaction(async (tx) => {
      const { rama } = await this.insertarPublicada(tx, { postulanteId: userId, vacanteId, cvVersionId, autorId: userId });

      return this.exigirRama(tx, rama.id, userId);
    });
  }

  async agregarCandidato(recruiterId: string, vacanteId: string, postulanteId: string): Promise<AddHitoResult> {
    return this.db.transaction(async (tx) => {
      // The Output Profile is how a Postulante presents themselves: nobody picks another CvVersion for them.
      const [perfil] = await tx
        .select({ id: cvVersions.id })
        .from(cvVersions)
        .where(and(eq(cvVersions.usuarioId, postulanteId), eq(cvVersions.esPerfilSalida, true)));

      if (!perfil) {
        throw new SinPerfilSalidaError();
      }

      const abierta = await this.insertarPublicada(tx, {
        postulanteId,
        vacanteId,
        cvVersionId: perfil.id,
        autorId: recruiterId,
        exigirPublicador: recruiterId,
      });

      return this.resultadoDeApertura(tx, abierta, recruiterId);
    });
  }

  async clone(id: string, userId: string, destino: CloneApplicationInput): Promise<AddHitoResult | null> {
    return this.db.transaction(async (tx) => {
      const [original] = await tx
        .select()
        .from(applications)
        .where(and(eq(applications.id, id), this.gestionadaPor(userId)));

      if (!original) {
        return null;
      }

      // A published branch stays published, and an external one stays external.
      if ((destino.destino === "publicada") !== (original.recruiterUsuarioId !== null)) {
        throw new DestinoDeClonInvalidoError();
      }

      const abierta =
        destino.destino === "publicada"
          ? await this.insertarPublicada(tx, {
              postulanteId: original.usuarioId,
              vacanteId: destino.vacanteId,
              cvVersionId: original.cvVersionId,
              autorId: userId,
              exigirPublicador: userId,
            })
          : await this.insertarClonExterno(tx, original, destino, userId);

      return this.resultadoDeApertura(tx, abierta, userId);
    });
  }

  async archive(id: string, userId: string): Promise<ArchiveResult | null> {
    return this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(applications)
        .set({ status: "Archivado", archived: true, lastUpdated: today() })
        .where(and(eq(applications.id, id), this.gestionadaPor(userId)))
        .returning();

      if (!updated) {
        return null;
      }

      await tx.insert(hitos).values({
        ramaId: id,
        date: today(),
        status: "Archivado",
        note: "Rama archivada",
        autorId: userId,
      });

      const application = await this.loadById(tx, id, userId);

      if (!application) {
        throw new Error(`Failed to load branch ${id} after archiving it`);
      }

      return {
        application,
        usuarioId: updated.usuarioId,
        recruiterUsuarioId: updated.recruiterUsuarioId,
      };
    });
  }

  async addHito(id: string, userId: string, input: CreateHitoInput): Promise<AddHitoResult | null> {
    return this.db.transaction(async (tx) => {
      const [owned] = await tx
        .select({
          usuarioId: applications.usuarioId,
          recruiterUsuarioId: applications.recruiterUsuarioId,
        })
        .from(applications)
        .where(and(eq(applications.id, id), this.gestionadaPor(userId)));

      if (!owned) {
        return null;
      }

      const [createdHito] = await tx
        .insert(hitos)
        .values({
          ramaId: id,
          date: input.date,
          status: input.status,
          note: input.note,
          daysInStage: input.daysInStage,
          tipo: input.tipo,
          fechaRecordatorioFollowUp: input.fechaRecordatorioFollowUp,
          observaciones: input.observaciones,
          autorId: userId,
        })
        .returning();

      if (!createdHito) {
        throw new Error(`Failed to add hito to branch ${id}`);
      }

      await tx
        .update(applications)
        .set({ status: input.status, lastUpdated: input.date })
        .where(and(eq(applications.id, id), this.gestionadaPor(userId)));

      const application = await this.loadById(tx, id, userId);

      if (!application) {
        throw new Error(`Failed to load branch ${id} after adding hito`);
      }

      return { application, hito: this.toHito(createdHito), ...owned };
    });
  }

  async addFeedback(branchId: string, hitoId: string, userId: string, input: CreateFeedbackInput): Promise<Feedback | null> {
    return this.db.transaction(async (tx) => {
      const [owned] = await tx
        .select({ id: hitos.id })
        .from(hitos)
        .innerJoin(applications, eq(hitos.ramaId, applications.id))
        .where(and(eq(hitos.id, hitoId), eq(applications.id, branchId), this.gestionadaPor(userId)));

      if (!owned) {
        return null;
      }

      const [created] = await tx
        .insert(feedbackTable)
        .values({
          hitoId,
          fechaEntrevista: input.fechaEntrevista,
          tipoEntrevista: input.tipoEntrevista,
          scoreTecnico: input.scoreTecnico,
          scoreCultura: input.scoreCultura,
          comentarios: input.comentarios,
          habilidadesFaltantes: [...input.habilidadesFaltantes],
        })
        .returning();

      if (!created) {
        throw new Error(`Failed to create feedback for hito ${hitoId}`);
      }

      return this.toFeedback(created);
    });
  }

  private async loadById(db: DbClient, id: string, userId: string): Promise<Application | null> {
    const [row] = await this.branchQuery(db).where(and(eq(applications.id, id), this.visibleTo(userId)));

    if (!row) {
      return null;
    }

    const timelines = await this.timelinesByBranchId(db, [row], userId);

    return this.toApplication(row, timelines.get(id) ?? [], userId);
  }

  /** A branch just written in this transaction, as `userId` reads it. */
  private async exigirRama(db: DbClient, id: string, userId: string): Promise<Application> {
    const branch = await this.loadById(db, id, userId);

    if (!branch) {
      throw new Error(`Failed to load branch ${id} after opening it`);
    }

    return branch;
  }

  /** What a use case needs to announce a process that has just started. */
  private async resultadoDeApertura(db: DbClient, { rama, hito }: RamaAbierta, userId: string): Promise<AddHitoResult> {
    return {
      application: await this.exigirRama(db, rama.id, userId),
      hito: this.toHito(hito),
      usuarioId: rama.usuarioId,
      recruiterUsuarioId: rama.recruiterUsuarioId,
    };
  }

  /** A branch and its first Hito go in together, so the timeline and the branch's own `status` never disagree. */
  private async insertarRama(db: DbClient, valores: typeof applications.$inferInsert, autorId: string): Promise<RamaAbierta> {
    const [rama] = await db.insert(applications).values(valores).returning();

    if (!rama) {
      throw new Error(`Failed to create a branch on vacante ${valores.vacanteId}`);
    }

    const [hito] = await db.insert(hitos).values({ ramaId: rama.id, date: rama.appliedDate, status: rama.status, autorId }).returning();

    if (!hito) {
      throw new Error(`Failed to add the first hito to branch ${rama.id}`);
    }

    return { rama, hito };
  }

  /** Opens a branch on a published vacancy, under the rules of applying to it. */
  private async insertarPublicada(db: DbClient, nueva: NuevaRamaPublicada): Promise<RamaAbierta> {
    const { postulanteId, vacanteId, cvVersionId, autorId } = nueva;
    const { vacante, recruiterNombre } = await this.bloquearParaPostular(db, nueva);
    const appliedDate = hoyArgentina();

    return this.insertarRama(
      db,
      {
        usuarioId: postulanteId,
        recruiterUsuarioId: vacante.datos.recruiterUsuarioId,
        vacanteId,
        cvVersionId,
        status: "Enviado",
        appliedDate,
        lastUpdated: appliedDate,
        recruiterName: recruiterNombre,
        techStack: [...vacante.datos.tecnologias],
        location: vacante.datos.modalidad,
        source: "JobBranch",
      },
      autorId,
    );
  }

  /** The same CvVersion sent to another posting: notes, salary, contact and Hitos stay with the original. */
  private async insertarClonExterno(
    db: DbClient,
    original: typeof applications.$inferSelect,
    { company, role }: Extract<CloneApplicationInput, { destino: "externa" }>,
    autorId: string,
  ): Promise<RamaAbierta> {
    await this.exigirCvUtilizable(db, original.usuarioId, original.cvVersionId);

    const empresa = await this.findOrCreateEmpresa(db, company);
    const vacante = await this.crearVacanteExterna(db, { empresaId: empresa.id, company, role, techStack: original.techStack });
    const appliedDate = hoyArgentina();

    return this.insertarRama(
      db,
      {
        usuarioId: original.usuarioId,
        vacanteId: vacante.id,
        cvVersionId: original.cvVersionId,
        status: "Enviado",
        appliedDate,
        lastUpdated: appliedDate,
        techStack: [...original.techStack],
        source: original.source,
      },
      autorId,
    );
  }

  /** Locks the vacancy so it cannot close, nor be applied to twice, between the check and the insert. */
  private async bloquearParaPostular(
    db: DbClient,
    { postulanteId, vacanteId, cvVersionId, exigirPublicador }: NuevaRamaPublicada,
  ): Promise<{ vacante: Vacante; recruiterNombre: string }> {
    const [fila] = await db
      .select({ vacante: vacantes, recruiterNombre: usuarios.nombreCompleto })
      .from(vacantes)
      .innerJoin(usuarios, eq(vacantes.recruiterUsuarioId, usuarios.id))
      .where(eq(vacantes.id, vacanteId))
      .for("update", { of: vacantes });

    // A draft is not announced to anyone, and a Recruiter fills only their own vacancies: either way it does not exist.
    const ajena = exigirPublicador !== undefined && fila?.vacante.recruiterUsuarioId !== exigirPublicador;

    if (!fila || fila.vacante.estado === "Borrador" || ajena) {
      throw new VacanteInexistenteError();
    }

    const vacante = vacanteDesdeFila(fila.vacante, null, hoyArgentina());
    const [vigente] = await db
      .select({ id: applications.id })
      .from(applications)
      .where(and(eq(applications.usuarioId, postulanteId), eq(applications.vacanteId, vacanteId), eq(applications.archived, false)));

    validarPostulacion({
      vacante,
      ramaVigenteId: vigente?.id ?? null,
      estadoCv: await this.estadoDelCv(db, postulanteId, cvVersionId),
    });

    return { vacante, recruiterNombre: fila.recruiterNombre };
  }

  /** Null when the CvVersion is not one of the Postulante's. */
  private async estadoDelCv(db: DbClient, postulanteId: string, cvVersionId: string): Promise<CvVersionEstado | null> {
    const [cv] = await db
      .select({ estado: cvVersions.estado })
      .from(cvVersions)
      .where(and(eq(cvVersions.id, cvVersionId), eq(cvVersions.usuarioId, postulanteId)));

    return (cv?.estado as CvVersionEstado | undefined) ?? null;
  }

  private async exigirCvUtilizable(db: DbClient, postulanteId: string, cvVersionId: string): Promise<void> {
    if (!esCvUtilizable(await this.estadoDelCv(db, postulanteId, cvVersionId))) {
      throw new CvNoDisponibleError();
    }
  }

  private async findOrCreateEmpresa(db: DbClient, nombre: string) {
    const [existing] = await db.select().from(empresas).where(eq(empresas.nombre, nombre));

    if (existing) {
      return existing;
    }

    const [created] = await db.insert(empresas).values({ nombre, industria: "No especificada" }).returning();

    if (!created) {
      throw new Error(`Failed to create empresa ${nombre}`);
    }

    return created;
  }

  /** A hand-typed Application hangs from a Vacante externa of its own, never from one someone else typed (ADR-0104). */
  private async crearVacanteExterna(
    db: DbClient,
    { empresaId, company, role, techStack, salary }: { empresaId: string; company: string; role: string; techStack: string[]; salary?: string },
  ) {
    const [created] = await db
      .insert(vacantes)
      .values({
        titulo: role,
        descripcion: `Vacante de ${role} en ${company}.`,
        tecnologiasRequeridas: [...techStack],
        rangoSalarial: salary ?? "No especificado",
        empresaId,
      })
      .returning();

    if (!created) {
      throw new Error(`Failed to create vacante ${role}`);
    }

    return created;
  }

  private async timelinesByBranchId(db: DbClient, ramas: Pick<BranchRow, "id" | "usuarioId">[], viewerId: string): Promise<Map<string, Hito[]>> {
    if (ramas.length === 0) {
      return new Map();
    }

    const duenos = new Map(ramas.map((rama) => [rama.id, rama.usuarioId]));

    const rows = await db
      .select()
      .from(hitos)
      .where(inArray(hitos.ramaId, [...duenos.keys()]))
      .orderBy(asc(hitos.date), asc(hitos.id));

    const timelines = new Map<string, Hito[]>();

    for (const row of rows) {
      const dueno = duenos.get(row.ramaId);
      const hito = this.toHito(row);

      // The Recruiter sees the stage, not what the Postulante wrote about it. No author means the owner.
      if (viewerId !== dueno && (row.autorId ?? dueno) === dueno) {
        hito.note = undefined;
        hito.observaciones = undefined;
      }

      const existing = timelines.get(row.ramaId);

      if (existing) {
        existing.push(hito);
      } else {
        timelines.set(row.ramaId, [hito]);
      }
    }

    return timelines;
  }

  private toHito(row: typeof hitos.$inferSelect): Hito {
    return {
      id: row.id,
      ramaId: row.ramaId,
      date: row.date,
      status: row.status as ApplicationStatus,
      note: row.note ?? undefined,
      daysInStage: row.daysInStage ?? undefined,
      tipo: row.tipo ?? undefined,
      fechaRecordatorioFollowUp: row.fechaRecordatorioFollowUp ?? undefined,
      observaciones: row.observaciones ?? undefined,
    };
  }

  private toFeedback(row: typeof feedbackTable.$inferSelect): Feedback {
    return {
      id: row.id,
      hitoId: row.hitoId,
      fechaEntrevista: row.fechaEntrevista,
      tipoEntrevista: row.tipoEntrevista,
      scoreTecnico: row.scoreTecnico,
      scoreCultura: row.scoreCultura,
      comentarios: row.comentarios,
      habilidadesFaltantes: row.habilidadesFaltantes,
    };
  }

  private toApplication(row: BranchRow, timeline: Hito[], viewerId: string): Application {
    // Private to the Postulante: their notes and salary expectations never reach the Recruiter (invariant 25).
    const esDueno = row.usuarioId === viewerId;
    const responsable: Parte | null =
      row.recruiterUsuarioId && row.responsableNombre && row.responsableEmail
        ? { usuarioId: row.recruiterUsuarioId, nombre: row.responsableNombre, email: row.responsableEmail }
        : null;
    // The typed contact is an external branch's only one; a published branch shows the Recruiter's account.
    const recruiter: Recruiter | undefined =
      !responsable && row.recruiterName
        ? {
            name: row.recruiterName,
            linkedin: row.recruiterLinkedin ?? undefined,
            email: row.recruiterEmail ?? undefined,
          }
        : undefined;

    return {
      id: row.id,
      vacanteId: row.vacanteId,
      company: row.company,
      role: row.role,
      status: row.status as ApplicationStatus,
      cvVersion: row.cvVersionName,
      appliedDate: row.appliedDate,
      lastUpdated: row.lastUpdated,
      recruiter,
      postulante: { usuarioId: row.usuarioId, nombre: row.postulanteNombre, email: row.postulanteEmail },
      responsable,
      puedeGestionar: (row.recruiterUsuarioId ?? row.usuarioId) === viewerId,
      techStack: row.techStack,
      notes: (esDueno && row.notes) || undefined,
      salary: (esDueno && row.salary) || undefined,
      location: row.location ?? undefined,
      source: row.source ?? undefined,
      archived: row.archived,
      timeline,
    };
  }
}
