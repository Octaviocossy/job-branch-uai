import { z } from "zod";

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

export type BranchAuditRecord = z.infer<typeof branchAuditRecordSchema>;
export type ChatAuditRecord = z.infer<typeof chatAuditRecordSchema>;
