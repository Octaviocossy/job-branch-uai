import { z } from "zod";
import { parteSchema } from "./application.schema";

/** What the audit trail of the Applications records. Each value is written by the operation it names. */
export const branchAuditActionSchema = z.enum([
  "BRANCH_CREATED",
  "BRANCH_APPLIED",
  "CANDIDATE_ADDED",
  "BRANCH_CLONED",
  "HITO_ADDED",
  "FEEDBACK_ADDED",
  "EVALUATION_HITO_ADDED",
  "BRANCH_REASSIGNED",
  "BRANCH_ARCHIVED",
  "BRANCH_REACTIVATED",
]);

export const sessionAuditActionSchema = z.enum(["LOGIN", "LOGOUT", "LOGIN_FAILED"]);

export const branchAuditRecordSchema = z.object({
  id: z.uuid(),
  branchId: z.uuid(),
  actorUserId: z.uuid().nullable(),
  action: z.string().min(1),
  occurredAt: z.date(),
  beforeSnapshot: z.record(z.string(), z.unknown()).nullable(),
  afterSnapshot: z.record(z.string(), z.unknown()).nullable(),
  hitoId: z.uuid().nullable(),
  correlationId: z.uuid().nullable(),
});

export const chatAuditRecordSchema = z.object({
  id: z.uuid(),
  branchId: z.uuid(),
  conversationId: z.uuid().nullable(),
  messageId: z.uuid().nullable(),
  actorUserId: z.uuid().nullable(),
  recipientUserId: z.uuid().nullable(),
  action: z.string().min(1),
  occurredAt: z.date(),
  messageCount: z.number().int().nonnegative().nullable(),
});

export const AUDIT_REPORT_PAGE_SIZE = 50;

const auditReportQueryBase = {
  /** Calendar days in Argentina, both included. */
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
  /** Part of the name or the email of who acted. */
  usuario: z.string().trim().min(1).max(100).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(1000).default(AUDIT_REPORT_PAGE_SIZE),
};

export const branchAuditReportQuerySchema = z.object({ ...auditReportQueryBase, accion: branchAuditActionSchema.optional() });
export const sessionAuditReportQuerySchema = z.object({ ...auditReportQueryBase, accion: sessionAuditActionSchema.optional() });

const snapshotSchema = z.record(z.string(), z.unknown()).nullable();

/** One change of one Application. The snapshots name the people, the vacancy and the CV version instead of their ids. */
export const branchAuditReportItemSchema = z.object({
  id: z.uuid(),
  action: branchAuditActionSchema,
  occurredAt: z.iso.datetime(),
  /** Null when the application itself caused the change. */
  actor: parteSchema.nullable(),
  /** Null when the branch no longer exists. */
  branch: z.object({ id: z.uuid(), company: z.string(), role: z.string(), postulante: z.string() }).nullable(),
  /** The `tipo` of the Hito the change recorded. */
  hito: z.string().nullable(),
  before: snapshotSchema,
  after: snapshotSchema,
});

export const sessionAuditReportItemSchema = z.object({
  id: z.uuid(),
  action: sessionAuditActionSchema,
  occurredAt: z.iso.datetime(),
  /** Null when nobody has the email a failed attempt used. */
  usuario: parteSchema.nullable(),
  email: z.string(),
});

export const branchAuditReportSchema = z.object({ items: z.array(branchAuditReportItemSchema), total: z.number().int() });
export const sessionAuditReportSchema = z.object({ items: z.array(sessionAuditReportItemSchema), total: z.number().int() });

export type BranchAuditAction = z.infer<typeof branchAuditActionSchema>;
export type SessionAuditAction = z.infer<typeof sessionAuditActionSchema>;
export type BranchAuditReportQuery = z.infer<typeof branchAuditReportQuerySchema>;
export type SessionAuditReportQuery = z.infer<typeof sessionAuditReportQuerySchema>;
export type BranchAuditReportItem = z.infer<typeof branchAuditReportItemSchema>;
export type SessionAuditReportItem = z.infer<typeof sessionAuditReportItemSchema>;
export type BranchAuditReport = z.infer<typeof branchAuditReportSchema>;
export type SessionAuditReport = z.infer<typeof sessionAuditReportSchema>;
export type BranchAuditRecord = z.infer<typeof branchAuditRecordSchema>;
export type ChatAuditRecord = z.infer<typeof chatAuditRecordSchema>;
