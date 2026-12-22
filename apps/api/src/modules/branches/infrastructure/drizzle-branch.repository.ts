import { Inject, Injectable } from "@nestjs/common";
import {
  type Application,
  type ApplicationStatus,
  type BranchSummary,
  type CloneApplicationInput,
  type CreateApplicationInput,
  type CvVersionEstado,
  type Feedback,
  type Hito,
  type HitoTipo,
  type Recruiter,
  type RecruiterResponsable,
  TERMINAL_STATUSES,
} from "@repo/models";
import { and, asc, desc, eq, inArray, ne, notInArray, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import type { DbClient } from "../../../database/db-client";
import { gestionadaPor } from "../../../database/gestionada-por";
import { applications, branchAudit, cvVersions, empresas, feedback as feedbackTable, hitos, personas, usuarios, vacantes } from "../../../database/schema/index";
import { Cipher } from "../../../shared/crypto/cipher";
import { hoyArgentina } from "../../../shared/time/fecha-argentina";
import type { Vacante } from "../../publicaciones/domain/vacante";
import { vacanteDesdeFila } from "../../publicaciones/infrastructure/vacante.mapper";
import type { AddHitoResult, ArchiveResult, BranchRepository, CambioDeResponsable, CvDeRama, FindAllByUserOptions, NuevoFeedback, NuevoHito } from "../domain/branch.repository";
import {
  CvNoDisponibleError,
  DestinoDeClonInvalidoError,
  FeedbackExistenteError,
  PostulacionDuplicadaError,
  SinPerfilSalidaError,
  VacanteInexistenteError,
} from "../domain/errors/postulacion.errors";
import { esCvUtilizable, validarPostulacion } from "../domain/postulacion";
import { usuarioQueGestiona } from "../domain/quien-gestiona";
import { puedeLeer } from "../domain/visibilidad-hito";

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
  responsableLinkedin: personas.linkedin,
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
  responsableLinkedin: string | null;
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
  /** The `Postulación` Hito, which announces that the process started. */
  hitoId: string;
}

@Injectable()
export class DrizzleBranchRepository implements BranchRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly cipher: Cipher,
  ) {}

  /** Who may read: both parties of the branch. */
  private visibleTo(userId: string) {
    return or(eq(applications.usuarioId, userId), eq(applications.recruiterUsuarioId, userId));
  }

  private branchQuery(db: DbClient) {
    return db
      .select(branchColumns)
      .from(applications)
      .innerJoin(vacantes, eq(applications.vacanteId, vacantes.id))
      .innerJoin(empresas, eq(vacantes.empresaId, empresas.id))
      .innerJoin(cvVersions, eq(applications.cvVersionId, cvVersions.id))
      .innerJoin(postulantes, eq(applications.usuarioId, postulantes.id))
      .leftJoin(responsables, eq(applications.recruiterUsuarioId, responsables.id))
      .leftJoin(personas, eq(applications.recruiterUsuarioId, personas.usuarioId));
  }

  async findAllByUser(userId: string, options?: FindAllByUserOptions): Promise<Application[]> {
    const rows = await this.branchQuery(this.db)
      .where(and(this.visibleTo(userId), options?.archived === undefined ? undefined : eq(applications.archived, options.archived)))
      .orderBy(desc(applications.lastUpdated));

    const timelines = await this.timelinesByBranchId(this.db, rows, userId);

    return rows.map((row) => this.toApplication(row, timelines.get(row.id) ?? [], userId));
  }

  async findById(id: string, userId: string): Promise<Application | null> {
    const application = await this.loadById(this.db, id, userId);

    if (!application) {
      return null;
    }

    const [cv] = await this.db.select({ carta: cvVersions.cartaPresentacion }).from(cvVersions).where(eq(cvVersions.id, application.cvVersionId));

    return { ...application, cartaPresentacion: cv?.carta ? this.cipher.decryptText(cv.carta) : undefined };
  }

  async buscarCvDeRama(branchId: string, recruiterId: string): Promise<CvDeRama | null> {
    const [rama] = await this.db
      .select({ cvVersionId: applications.cvVersionId, postulanteId: applications.usuarioId })
      .from(applications)
      .where(and(eq(applications.id, branchId), eq(applications.recruiterUsuarioId, recruiterId)));

    return rama ?? null;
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

      const application = await this.exigirRama(tx, rama.id, userId);
      await this.registrarAuditoria(tx, rama.id, userId, "BRANCH_CREATED", null, this.snapshot(application), null);
      return application;
    });
  }

  async crearDesdeVacante(userId: string, vacanteId: string, cvVersionId: string): Promise<Application> {
    return this.db.transaction(async (tx) => {
      const { rama } = await this.insertarPublicada(tx, { postulanteId: userId, vacanteId, cvVersionId, autorId: userId });

      const application = await this.exigirRama(tx, rama.id, userId);
      await this.registrarAuditoria(tx, rama.id, userId, "BRANCH_APPLIED", null, this.snapshot(application), null);
      return application;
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

      const result = await this.resultadoDeApertura(tx, abierta, recruiterId);
      await this.registrarAuditoria(tx, abierta.rama.id, recruiterId, "CANDIDATE_ADDED", null, this.snapshot(result.application), abierta.hitoId);
      return result;
    });
  }

  async clone(id: string, userId: string, destino: CloneApplicationInput): Promise<AddHitoResult | null> {
    return this.db.transaction(async (tx) => {
      const [original] = await tx
        .select()
        .from(applications)
        .where(and(eq(applications.id, id), gestionadaPor(userId)));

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

      const before = this.snapshotFromRow(original);
      const result = await this.resultadoDeApertura(tx, abierta, userId);
      await this.registrarAuditoria(tx, abierta.rama.id, userId, "BRANCH_CLONED", before, this.snapshot(result.application), abierta.hitoId);
      return result;
    });
  }

  async archive(id: string, userId: string, motivo: string): Promise<ArchiveResult | null> {
    return this.db.transaction(async (tx) => {
      const [before] = await tx.select().from(applications).where(eq(applications.id, id));
      // The status stays: archiving takes the branch off the boards and says nothing about how the process went.
      const [updated] = await tx
        .update(applications)
        .set({ archived: true, lastUpdated: hoyArgentina() })
        .where(and(eq(applications.id, id), gestionadaPor(userId), eq(applications.archived, false)))
        .returning();

      if (!updated) {
        return null;
      }

      const hitoId = await this.insertarHito(tx, { ramaId: id, tipo: "Archivo", date: hoyArgentina(), status: updated.status, observaciones: motivo, autorId: userId });
      const application = await this.exigirRama(tx, id, userId);
      await this.registrarAuditoria(tx, id, userId, "BRANCH_ARCHIVED", before ? this.snapshotFromRow(before) : null, this.snapshot(application), hitoId);

      return {
        application,
        hito: this.hitoDe(application, hitoId),
        usuarioId: updated.usuarioId,
        recruiterUsuarioId: updated.recruiterUsuarioId,
      };
    });
  }

  async addHito(id: string, userId: string, hito: NuevoHito): Promise<AddHitoResult | null> {
    return this.db.transaction(async (tx) => {
      const [before] = await tx.select().from(applications).where(eq(applications.id, id));
      // The update goes first: it locks the branch and checks it again (invariant 9), so that a request that lost the
      // race to an archiving or to the end of the process writes nothing.
      const [owned] = await tx
        .update(applications)
        .set({ status: hito.status, lastUpdated: hoyArgentina() })
        .where(and(eq(applications.id, id), gestionadaPor(userId), eq(applications.archived, false), notInArray(applications.status, [...TERMINAL_STATUSES])))
        .returning({ usuarioId: applications.usuarioId, recruiterUsuarioId: applications.recruiterUsuarioId });

      if (!owned) {
        return null;
      }

      const hitoId = await this.insertarHito(tx, {
        ramaId: id,
        tipo: hito.tipo,
        date: hito.date,
        status: hito.status,
        observaciones: hito.observaciones,
        daysInStage: hito.daysInStage,
        fechaRecordatorioFollowUp: hito.fechaRecordatorioFollowUp,
        autorId: userId,
      });
      const application = await this.exigirRama(tx, id, userId);
      await this.registrarAuditoria(tx, id, userId, "HITO_ADDED", before ? this.snapshotFromRow(before) : null, this.snapshot(application), hitoId);

      return { application, hito: this.hitoDe(application, hitoId), ...owned };
    });
  }

  async addFeedback(branchId: string, hitoId: string, userId: string, nuevo: NuevoFeedback): Promise<Feedback | null> {
    return this.db.transaction(async (tx) => {
      const [owned] = await tx
        .select({ id: hitos.id })
        .from(hitos)
        .innerJoin(applications, eq(hitos.ramaId, applications.id))
        .where(and(eq(hitos.id, hitoId), eq(applications.id, branchId), gestionadaPor(userId), eq(applications.archived, false)))
        // Held until the Feedback is in, so that the branch cannot be archived in between.
        .for("share", { of: applications });

      if (!owned) {
        return null;
      }

      // The unique `hito_id` decides, so two requests that arrive at once cannot both be saved.
      const [created] = await tx
        .insert(feedbackTable)
        .values({
          hitoId,
          fechaEntrevista: nuevo.fechaEntrevista,
          tipoEntrevista: nuevo.tipoEntrevista,
          scoreTecnico: nuevo.scoreTecnico,
          scoreCultura: nuevo.scoreCultura,
          fortalezas: this.cipher.encryptText(nuevo.fortalezas),
          debilidades: this.cipher.encryptText(nuevo.debilidades),
          veredicto: this.cipher.encryptText(nuevo.veredicto),
          habilidadesFaltantes: [...nuevo.habilidadesFaltantes],
        })
        .onConflictDoNothing({ target: feedbackTable.hitoId })
        .returning();

      if (!created) {
        throw new FeedbackExistenteError();
      }

      await this.registrarAuditoria(tx, branchId, userId, "FEEDBACK_ADDED", null, { hitoId, feedbackCreated: true }, hitoId);
      return this.toFeedback(created);
    });
  }

  async findFeedback(branchId: string, hitoId: string, userId: string): Promise<Feedback | null> {
    const [row] = await this.db
      .select({ fila: feedbackTable })
      .from(feedbackTable)
      .innerJoin(hitos, eq(feedbackTable.hitoId, hitos.id))
      .innerJoin(applications, eq(hitos.ramaId, applications.id))
      .where(and(eq(hitos.id, hitoId), eq(applications.id, branchId), gestionadaPor(userId)));

    return row ? this.toFeedback(row.fila) : null;
  }

  async listarTodas(): Promise<BranchSummary[]> {
    const rows = await this.branchQuery(this.db).orderBy(desc(applications.lastUpdated));

    return rows.map((row) => this.toSummary(row));
  }

  async buscarResumen(id: string): Promise<BranchSummary | null> {
    const [row] = await this.branchQuery(this.db).where(eq(applications.id, id));

    return row ? this.toSummary(row) : null;
  }

  async reasignar(id: string, { anteriorId, recruiterId }: CambioDeResponsable, autorId: string, hito: NuevoHito): Promise<Hito | null> {
    return this.db.transaction(async (tx) => {
      const [before] = await tx.select().from(applications).where(eq(applications.id, id));
      const [reasignada] = await tx
        .update(applications)
        .set({ recruiterUsuarioId: recruiterId, lastUpdated: hoyArgentina() })
        .where(and(eq(applications.id, id), eq(applications.archived, false), eq(applications.recruiterUsuarioId, anteriorId)))
        .returning({ id: applications.id });

      if (!reasignada) {
        return null;
      }

      const created = await this.anotarHito(tx, id, autorId, hito);
      if (created) {
        await this.registrarAuditoria(tx, id, autorId, "BRANCH_REASSIGNED", before ? this.snapshotFromRow(before) : null, { recruiterUsuarioId: recruiterId }, created.id);
      }
      return created;
    });
  }

  async reactivar(id: string, autorId: string, hito: NuevoHito): Promise<Hito | null> {
    return this.db.transaction(async (tx) => {
      const [before] = await tx.select().from(applications).where(eq(applications.id, id));
      const [reactivada] = await tx
        .update(applications)
        .set({ archived: false, lastUpdated: hoyArgentina() })
        .where(and(eq(applications.id, id), eq(applications.archived, true)))
        .returning({ usuarioId: applications.usuarioId, vacanteId: applications.vacanteId });

      if (!reactivada) {
        return null;
      }

      // Only a published vacancy limits its Postulante to one active branch, whatever state it is in today.
      if (await this.bloquearPublicada(tx, reactivada.vacanteId)) {
        const otraId = await this.ramaVigente(tx, reactivada.usuarioId, reactivada.vacanteId, id);

        if (otraId) {
          // Rolls the update back.
          throw new PostulacionDuplicadaError(otraId);
        }
      }

      const created = await this.anotarHito(tx, id, autorId, hito);
      if (created) {
        await this.registrarAuditoria(tx, id, autorId, "BRANCH_REACTIVATED", before ? this.snapshotFromRow(before) : null, { archived: false }, created.id);
      }
      return created;
    });
  }

  private snapshot(application: Application): Record<string, unknown> {
    return {
      id: application.id,
      vacanteId: application.vacanteId,
      cvVersionId: application.cvVersionId,
      status: application.status,
      appliedDate: application.appliedDate,
      lastUpdated: application.lastUpdated,
      techStack: application.techStack,
      location: application.location ?? null,
      source: application.source ?? null,
      archived: application.archived,
    };
  }

  private snapshotFromRow(row: typeof applications.$inferSelect): Record<string, unknown> {
    return {
      id: row.id,
      usuarioId: row.usuarioId,
      recruiterUsuarioId: row.recruiterUsuarioId ?? null,
      vacanteId: row.vacanteId,
      cvVersionId: row.cvVersionId,
      status: row.status,
      appliedDate: row.appliedDate,
      lastUpdated: row.lastUpdated,
      techStack: row.techStack,
      location: row.location ?? null,
      source: row.source ?? null,
      archived: row.archived,
    };
  }

  private async registrarAuditoria(
    db: DbClient,
    branchId: string,
    actorUserId: string,
    action: string,
    beforeSnapshot: Record<string, unknown> | null,
    afterSnapshot: Record<string, unknown> | null,
    hitoId: string | null,
  ): Promise<void> {
    await db.insert(branchAudit).values({
      branchId,
      actorUserId,
      action,
      beforeSnapshot,
      afterSnapshot,
      hitoId,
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
      throw new Error(`Failed to load branch ${id} after writing it`);
    }

    return branch;
  }

  /** What a use case needs to announce a process that has just started. */
  private async resultadoDeApertura(db: DbClient, { rama, hitoId }: RamaAbierta, userId: string): Promise<AddHitoResult> {
    const application = await this.exigirRama(db, rama.id, userId);

    return {
      application,
      hito: this.hitoDe(application, hitoId),
      usuarioId: rama.usuarioId,
      recruiterUsuarioId: rama.recruiterUsuarioId,
    };
  }

  /** A Hito just written, taken from the branch as its author reads it. */
  private hitoDe({ id, timeline }: Application, hitoId: string): Hito {
    const hito = timeline.find((candidato) => candidato.id === hitoId);

    if (!hito) {
      throw new Error(`Failed to load hito ${hitoId} of branch ${id}`);
    }

    return hito;
  }

  /** One Hito per statement: `registradoEn` is what orders the timeline, and each one gets its own. */
  private async insertarHito(db: DbClient, valores: typeof hitos.$inferInsert): Promise<string> {
    const [hito] = await db.insert(hitos).values(valores).returning({ id: hitos.id });

    if (!hito) {
      throw new Error(`Failed to add a ${valores.tipo} hito to branch ${valores.ramaId}`);
    }

    return hito.id;
  }

  /** Appends a Hito and reads it back with its issuer, for a caller who is no party to the branch. */
  private async anotarHito(db: DbClient, ramaId: string, autorId: string, hito: NuevoHito): Promise<Hito> {
    const id = await this.insertarHito(db, { ...hito, ramaId, autorId });
    const [row] = await db.select({ fila: hitos, autorNombre: usuarios.nombreCompleto }).from(hitos).leftJoin(usuarios, eq(hitos.autorId, usuarios.id)).where(eq(hitos.id, id));

    if (!row) {
      throw new Error(`Failed to load hito ${id} of branch ${ramaId}`);
    }

    // A Hito just appended has no Feedback yet.
    return this.toHito(row.fila, row.autorNombre, false);
  }

  /** A branch and its first Hito go in together, so the timeline and the branch's own `status` never disagree. */
  private async insertarRama(db: DbClient, valores: typeof applications.$inferInsert, autorId: string): Promise<RamaAbierta> {
    const [rama] = await db.insert(applications).values(valores).returning();

    if (!rama) {
      throw new Error(`Failed to create a branch on vacante ${valores.vacanteId}`);
    }

    const hitoId = await this.insertarHito(db, { ramaId: rama.id, tipo: "Postulación", date: rama.appliedDate, status: rama.status, autorId });

    return { rama, hitoId };
  }

  /** Opens a branch on a published vacancy, under the rules of applying to it. */
  private async insertarPublicada(db: DbClient, nueva: NuevaRamaPublicada): Promise<RamaAbierta> {
    const { postulanteId, vacanteId, cvVersionId, autorId } = nueva;
    const { vacante, recruiterNombre } = await this.bloquearParaPostular(db, nueva);
    const appliedDate = hoyArgentina();

    const abierta = await this.insertarRama(
      db,
      {
        usuarioId: postulanteId,
        recruiterUsuarioId: vacante.datos.recruiterUsuarioId,
        vacanteId,
        cvVersionId,
        status: "Enviado",
        appliedDate,
        lastUpdated: appliedDate,
        techStack: [...vacante.datos.tecnologias],
        location: vacante.datos.modalidad,
        source: "JobBranch",
      },
      autorId,
    );

    // RF12 asks for the assignment to be on record. The application makes it, so it has no author: SYSTEM.
    await this.insertarHito(db, {
      ramaId: abierta.rama.id,
      tipo: "Asignación de responsable",
      date: appliedDate,
      status: abierta.rama.status,
      observaciones: `Responsable: ${recruiterNombre}, quien publicó la vacante.`,
      autorId: null,
    });

    return abierta;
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
    const fila = await this.bloquearPublicada(db, vacanteId);

    // A draft is not announced to anyone, and a Recruiter fills only their own vacancies: either way it does not exist.
    const ajena = exigirPublicador !== undefined && fila?.vacante.recruiterUsuarioId !== exigirPublicador;

    if (!fila || fila.vacante.estado === "Borrador" || ajena) {
      throw new VacanteInexistenteError();
    }

    const vacante = vacanteDesdeFila(fila.vacante, null, hoyArgentina());

    validarPostulacion({
      vacante,
      ramaVigenteId: await this.ramaVigente(db, postulanteId, vacanteId),
      estadoCv: await this.estadoDelCv(db, postulanteId, cvVersionId),
    });

    return { vacante, recruiterNombre: fila.recruiterNombre };
  }

  /** Locks a published vacancy until the transaction ends; undefined when it is external or does not exist. */
  private async bloquearPublicada(db: DbClient, vacanteId: string) {
    const [fila] = await db
      .select({ vacante: vacantes, recruiterNombre: usuarios.nombreCompleto })
      .from(vacantes)
      .innerJoin(usuarios, eq(vacantes.recruiterUsuarioId, usuarios.id))
      .where(eq(vacantes.id, vacanteId))
      .for("update", { of: vacantes });

    return fila;
  }

  /** The Postulante's active branch on the vacancy, other than `excepto`; null when there is none. */
  private async ramaVigente(db: DbClient, postulanteId: string, vacanteId: string, excepto?: string): Promise<string | null> {
    const [vigente] = await db
      .select({ id: applications.id })
      .from(applications)
      .where(
        and(eq(applications.usuarioId, postulanteId), eq(applications.vacanteId, vacanteId), eq(applications.archived, false), excepto ? ne(applications.id, excepto) : undefined),
      );

    return vigente?.id ?? null;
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

  private async timelinesByBranchId(db: DbClient, ramas: Pick<BranchRow, "id" | "usuarioId" | "recruiterUsuarioId">[], viewerId: string): Promise<Map<string, Hito[]>> {
    if (ramas.length === 0) {
      return new Map();
    }

    const porId = new Map(ramas.map((rama) => [rama.id, rama]));

    const rows = await db
      .select({ fila: hitos, autorNombre: usuarios.nombreCompleto, feedbackId: feedbackTable.id })
      .from(hitos)
      .leftJoin(usuarios, eq(hitos.autorId, usuarios.id))
      // At most one per Hito, so the join adds no rows.
      .leftJoin(feedbackTable, eq(feedbackTable.hitoId, hitos.id))
      .where(inArray(hitos.ramaId, [...porId.keys()]))
      .orderBy(asc(hitos.registradoEn), asc(hitos.id));

    const timelines = new Map<string, Hito[]>();

    for (const { fila, autorNombre, feedbackId } of rows) {
      const rama = porId.get(fila.ramaId);

      // With no owner to compare against, the other party could read the owner's texts, so the read stops.
      if (!rama) {
        throw new Error(`Failed to resolve the owner of branch ${fila.ramaId}`);
      }

      // Only whoever works on the branch learns that a Feedback exists.
      const hito = this.toHito(fila, autorNombre, feedbackId !== null && usuarioQueGestiona(rama) === viewerId);

      // Left out here, so that a text the caller may not read never leaves the API (invariant 25).
      if (!puedeLeer(viewerId, rama.usuarioId, { autorId: fila.autorId, tipo: hito.tipo })) {
        hito.observaciones = undefined;
      }

      const existing = timelines.get(fila.ramaId);

      if (existing) {
        existing.push(hito);
      } else {
        timelines.set(fila.ramaId, [hito]);
      }
    }

    return timelines;
  }

  private toHito(row: typeof hitos.$inferSelect, autorNombre: string | null, tieneFeedback: boolean): Hito {
    return {
      id: row.id,
      ramaId: row.ramaId,
      tipo: row.tipo as HitoTipo,
      date: row.date,
      status: row.status as ApplicationStatus,
      registradoEn: row.registradoEn.toISOString(),
      emisor: row.autorId && autorNombre ? { usuarioId: row.autorId, nombre: autorNombre } : { usuarioId: null, nombre: "SYSTEM" },
      observaciones: row.observaciones ?? undefined,
      daysInStage: row.daysInStage ?? undefined,
      fechaRecordatorioFollowUp: row.fechaRecordatorioFollowUp ?? undefined,
      tieneFeedback,
    };
  }

  private toFeedback(row: typeof feedbackTable.$inferSelect): Feedback {
    return {
      id: row.id,
      hitoId: row.hitoId,
      fechaEntrevista: row.fechaEntrevista,
      tipoEntrevista: row.tipoEntrevista as Feedback["tipoEntrevista"],
      scoreTecnico: row.scoreTecnico,
      scoreCultura: row.scoreCultura,
      fortalezas: this.cipher.decryptText(row.fortalezas),
      debilidades: this.cipher.decryptText(row.debilidades),
      veredicto: this.cipher.decryptText(row.veredicto),
      habilidadesFaltantes: row.habilidadesFaltantes,
    };
  }

  /** The account of the responsible Recruiter; null on an external branch. */
  private toResponsable(row: BranchRow): RecruiterResponsable | null {
    if (!row.recruiterUsuarioId || !row.responsableNombre || !row.responsableEmail) {
      return null;
    }

    return {
      usuarioId: row.recruiterUsuarioId,
      nombre: row.responsableNombre,
      email: row.responsableEmail,
      linkedin: row.responsableLinkedin ?? undefined,
    };
  }

  private toSummary(row: BranchRow): BranchSummary {
    return {
      id: row.id,
      company: row.company,
      role: row.role,
      status: row.status as ApplicationStatus,
      appliedDate: row.appliedDate,
      lastUpdated: row.lastUpdated,
      postulante: { usuarioId: row.usuarioId, nombre: row.postulanteNombre, email: row.postulanteEmail },
      responsable: this.toResponsable(row),
      archived: row.archived,
    };
  }

  private toApplication(row: BranchRow, timeline: Hito[], viewerId: string): Application {
    // Private to the Postulante: their notes and salary expectations never reach the Recruiter (invariant 25).
    const esDueno = row.usuarioId === viewerId;
    const responsable = this.toResponsable(row);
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
      cvVersionId: row.cvVersionId,
      appliedDate: row.appliedDate,
      lastUpdated: row.lastUpdated,
      recruiter,
      postulante: { usuarioId: row.usuarioId, nombre: row.postulanteNombre, email: row.postulanteEmail },
      responsable,
      puedeGestionar: usuarioQueGestiona(row) === viewerId,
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
