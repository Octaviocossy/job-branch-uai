import { join, resolve } from "node:path";

/** Where the chat stores its attachments, and what a backup copies. */
export function uploadsDir(): string {
  return resolve(process.env.UPLOADS_DIR ?? join(process.cwd(), "uploads"));
}
