import { join, resolve } from "node:path";

/** Root of the files the API writes at runtime. Never served statically: each file goes out through a guarded endpoint. */
export function uploadsDir(): string {
  return resolve(process.env.UPLOADS_DIR ?? join(process.cwd(), "uploads"));
}
