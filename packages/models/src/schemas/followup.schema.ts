import { z } from "zod";
import { applicationStatusSchema } from "./hito.schema";

export const followupUrgencySchema = z.enum(["ok", "warn", "critical"]);

export const followupThresholdsSchema = z.object({
  warn: z.number().int().positive(),
  critical: z.number().int().positive(),
});

/** Who to write to: the Postulante on a published Application, the typed Recruiter contact on an external one. */
export const followupContactoSchema = z.object({
  rol: z.enum(["postulante", "recruiter"]),
  nombre: z.string().min(1),
  email: z.string().optional(),
  linkedin: z.string().optional(),
});

export const followupItemSchema = z.object({
  ramaId: z.uuid(),
  company: z.string().min(1),
  role: z.string().min(1),
  status: applicationStatusSchema,
  lastUpdated: z.iso.date(),
  daysSince: z.number().int().nonnegative(),
  urgency: followupUrgencySchema,
  contacto: followupContactoSchema.nullable(),
});

export const followupSummarySchema = z.object({
  critical: z.number().int().nonnegative(),
  warn: z.number().int().nonnegative(),
  ok: z.number().int().nonnegative(),
});

export const followupListResponseSchema = z.object({
  items: z.array(followupItemSchema),
  summary: followupSummarySchema,
  thresholds: followupThresholdsSchema,
});

export type FollowupUrgency = z.infer<typeof followupUrgencySchema>;
export type FollowupThresholds = z.infer<typeof followupThresholdsSchema>;
export type FollowupContacto = z.infer<typeof followupContactoSchema>;
export type FollowupItem = z.infer<typeof followupItemSchema>;
export type FollowupSummary = z.infer<typeof followupSummarySchema>;
export type FollowupListResponse = z.infer<typeof followupListResponseSchema>;
