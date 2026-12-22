import { z } from "zod";

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().int().positive().default(3001),
    CORS_ORIGIN: z.url().default("http://localhost:3000"),
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
    JWT_EXPIRES_IN: z.string().default("1d"),
    /** Encrypts CV files and cover letters (ADR-0102). No default: a published key would only look like encryption. */
    ENCRYPTION_KEY: z.base64("ENCRYPTION_KEY must be base64").refine((key) => Buffer.from(key, "base64").length === 32, "ENCRYPTION_KEY must decode to 32 bytes"),
    // Email copies of notifications. The defaults reach the development Mailpit (`pnpm --filter api mail:up`).
    SMTP_HOST: z.string().default("localhost"),
    SMTP_PORT: z.coerce.number().int().positive().default(1025),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    SMTP_FROM: z.string().default("JobBranch <no-reply@jobbranch.local>"),
    /** Where the links in an email point to. */
    WEB_URL: z.url().default("http://localhost:3000"),
    /** Days without activity after which an Application asks for a follow-up: the daily job and every screen share them. */
    FOLLOWUP_WARN_DAYS: z.coerce.number().int().positive().default(7),
    FOLLOWUP_CRITICAL_DAYS: z.coerce.number().int().positive().default(15),
  })
  .refine((env) => env.FOLLOWUP_WARN_DAYS < env.FOLLOWUP_CRITICAL_DAYS, {
    message: "FOLLOWUP_CRITICAL_DAYS must be greater than FOLLOWUP_WARN_DAYS",
    path: ["FOLLOWUP_CRITICAL_DAYS"],
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  return envSchema.parse(config);
}
