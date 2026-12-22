export const ENVIADOR_EMAIL = Symbol("ENVIADOR_EMAIL");
export const CANAL_TIEMPO_REAL = Symbol("CANAL_TIEMPO_REAL");

export interface Email {
  destinatario: string;
  asunto: string;
  texto: string;
}

export interface EnviadorEmail {
  /** Rejects when the mail server did not accept the message. */
  enviar(email: Email): Promise<void>;
}

export interface CanalTiempoReal {
  /** Tells the Usuario's open tabs how many notifications are unread; never what they say. */
  avisar(usuarioId: string, noLeidas: number): Promise<void>;
}
