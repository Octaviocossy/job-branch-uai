import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const VERSION = 1;
const IV_BYTES = 12;
const TAG_BYTES = 16;
/** Version, iv and tag: nothing shorter can be a payload. */
const HEADER_BYTES = 1 + IV_BYTES + TAG_BYTES;

/** AES-256-GCM (ADR-0102). Layout: version (1 byte) | iv (12) | tag (16) | ciphertext. Text travels as base64. */
export class Cipher {
  private constructor(private readonly key: Buffer) {}

  /** `key`: base64 of 32 bytes; `env.validation.ts` checks it. */
  static fromBase64(key: string): Cipher {
    return new Cipher(Buffer.from(key, "base64"));
  }

  encrypt(plain: Buffer): Buffer {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, this.key, iv, { authTagLength: TAG_BYTES });
    const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);

    return Buffer.concat([Buffer.from([VERSION]), iv, cipher.getAuthTag(), encrypted]);
  }

  /** Throws when the payload was altered, is truncated, or was written with another key. */
  decrypt(payload: Buffer): Buffer {
    if (payload.length < HEADER_BYTES || payload[0] !== VERSION) {
      throw new Error("Unreadable encrypted payload");
    }

    const decipher = createDecipheriv(ALGORITHM, this.key, payload.subarray(1, 1 + IV_BYTES), { authTagLength: TAG_BYTES });
    decipher.setAuthTag(payload.subarray(1 + IV_BYTES, HEADER_BYTES));

    return Buffer.concat([decipher.update(payload.subarray(HEADER_BYTES)), decipher.final()]);
  }

  encryptText(plain: string): string {
    return this.encrypt(Buffer.from(plain, "utf8")).toString("base64");
  }

  decryptText(payload: string): string {
    return this.decrypt(Buffer.from(payload, "base64")).toString("utf8");
  }
}
