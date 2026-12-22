import { describe, expect, it } from "vitest";
import { validateEnv } from "./env.validation";

/** Base64 of 32 bytes. */
const ENCRYPTION_KEY = "dGVzdC1vbmx5LWtleS1ub3QtZm9yLXByb2R1Y3Rpb24=";

describe("validateEnv", () => {
  it("applies a default to every variable but DATABASE_URL, JWT_SECRET and ENCRYPTION_KEY", () => {
    const env = validateEnv({ DATABASE_URL: "postgres://x", JWT_SECRET: "a-very-long-secret-value", ENCRYPTION_KEY });

    expect(env).toEqual({
      NODE_ENV: "development",
      PORT: 3001,
      CORS_ORIGIN: "http://localhost:3000",
      DATABASE_URL: "postgres://x",
      JWT_SECRET: "a-very-long-secret-value",
      JWT_EXPIRES_IN: "1d",
      ENCRYPTION_KEY,
      SMTP_HOST: "localhost",
      SMTP_PORT: 1025,
      SMTP_FROM: "JobBranch <no-reply@jobbranch.local>",
      WEB_URL: "http://localhost:3000",
      FOLLOWUP_WARN_DAYS: 7,
      FOLLOWUP_CRITICAL_DAYS: 15,
    });
  });

  it("throws when DATABASE_URL is missing", () => {
    expect(() => validateEnv({ JWT_SECRET: "a-very-long-secret-value", ENCRYPTION_KEY })).toThrow("DATABASE_URL");
  });

  it("throws when JWT_SECRET is missing", () => {
    expect(() => validateEnv({ DATABASE_URL: "postgres://x", ENCRYPTION_KEY })).toThrow("JWT_SECRET");
  });

  it("throws when JWT_SECRET is shorter than 16 characters", () => {
    expect(() => validateEnv({ DATABASE_URL: "postgres://x", JWT_SECRET: "short", ENCRYPTION_KEY })).toThrow("JWT_SECRET");
  });

  it.each([
    ["is missing", undefined],
    ["is not base64", "this is not base64 at all, not even close!!!"],
    ["decodes to 16 bytes", Buffer.alloc(16).toString("base64")],
  ])("throws when ENCRYPTION_KEY %s", (_caso, clave) => {
    expect(() => validateEnv({ DATABASE_URL: "postgres://x", JWT_SECRET: "a-very-long-secret-value", ENCRYPTION_KEY: clave })).toThrow("ENCRYPTION_KEY");
  });

  it("round-trips a fully specified, valid env", () => {
    const input = {
      NODE_ENV: "production",
      PORT: "8080",
      CORS_ORIGIN: "https://example.com",
      DATABASE_URL: "postgres://x",
      JWT_SECRET: "a-very-long-secret-value",
      JWT_EXPIRES_IN: "12h",
      ENCRYPTION_KEY,
      SMTP_HOST: "smtp.example.com",
      SMTP_PORT: "587",
      SMTP_USER: "user",
      SMTP_PASSWORD: "test-only",
      SMTP_FROM: "avisos@example.com",
      WEB_URL: "https://example.com",
    };

    expect(validateEnv(input)).toEqual({
      NODE_ENV: "production",
      PORT: 8080,
      CORS_ORIGIN: "https://example.com",
      DATABASE_URL: "postgres://x",
      JWT_SECRET: "a-very-long-secret-value",
      JWT_EXPIRES_IN: "12h",
      ENCRYPTION_KEY,
      SMTP_HOST: "smtp.example.com",
      SMTP_PORT: 587,
      SMTP_USER: "user",
      SMTP_PASSWORD: "test-only",
      SMTP_FROM: "avisos@example.com",
      WEB_URL: "https://example.com",
      FOLLOWUP_WARN_DAYS: 7,
      FOLLOWUP_CRITICAL_DAYS: 15,
    });
  });

  it("reads the follow-up thresholds as numbers", () => {
    const env = validateEnv({ DATABASE_URL: "postgres://x", JWT_SECRET: "a-very-long-secret-value", ENCRYPTION_KEY, FOLLOWUP_WARN_DAYS: "3", FOLLOWUP_CRITICAL_DAYS: "10" });

    expect(env).toMatchObject({ FOLLOWUP_WARN_DAYS: 3, FOLLOWUP_CRITICAL_DAYS: 10 });
  });

  it.each([
    ["equals the critical one", "15", "15"],
    ["is past the critical one", "20", "15"],
  ])("throws when the warning threshold %s", (_caso, warn, critical) => {
    const config = { DATABASE_URL: "postgres://x", JWT_SECRET: "a-very-long-secret-value", ENCRYPTION_KEY, FOLLOWUP_WARN_DAYS: warn, FOLLOWUP_CRITICAL_DAYS: critical };

    expect(() => validateEnv(config)).toThrow("FOLLOWUP_CRITICAL_DAYS");
  });
});
