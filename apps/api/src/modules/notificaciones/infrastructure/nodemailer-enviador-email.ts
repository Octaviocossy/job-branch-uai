import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createTransport, type Transporter } from "nodemailer";
import type { Env } from "../../../config/env.validation";
import type { Email, EnviadorEmail } from "../domain/canales";

const TIMEOUT_MS = 10_000;

@Injectable()
export class NodemailerEnviadorEmail implements EnviadorEmail {
  private readonly transporte: Transporter;
  private readonly remitente: string;

  constructor(config: ConfigService<Env, true>) {
    const user = config.get("SMTP_USER", { infer: true });
    const pass = config.get("SMTP_PASSWORD", { infer: true });
    const port = config.get("SMTP_PORT", { infer: true });

    this.remitente = config.get("SMTP_FROM", { infer: true });
    this.transporte = createTransport({
      host: config.get("SMTP_HOST", { infer: true }),
      port,
      secure: port === 465,
      // Credentials never travel in the clear: without TLS the send fails instead.
      ...(user && pass ? { auth: { user, pass }, requireTLS: port !== 465 } : {}),
      connectionTimeout: TIMEOUT_MS,
      greetingTimeout: TIMEOUT_MS,
      socketTimeout: TIMEOUT_MS,
    });
  }

  async enviar({ destinatario, asunto, texto }: Email): Promise<void> {
    await this.transporte.sendMail({ from: this.remitente, to: destinatario, subject: asunto, text: texto });
  }
}
