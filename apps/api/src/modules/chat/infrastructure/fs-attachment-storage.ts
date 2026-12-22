import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { AttachmentStorage } from "../domain/attachment-storage";

/** Keeps each file at `<rootDir>/<applicationId>/<uuid><extension>`. Callers check both names before they get here. */
export class FsAttachmentStorage implements AttachmentStorage {
  constructor(private readonly rootDir: string) {}

  async save(applicationId: string, extension: string, content: Buffer): Promise<string> {
    const fileName = `${randomUUID()}${extension}`;

    await mkdir(join(this.rootDir, applicationId), { recursive: true });
    await writeFile(this.pathOf(applicationId, fileName), content);

    return fileName;
  }

  async read(applicationId: string, fileName: string): Promise<Buffer | null> {
    try {
      return await readFile(this.pathOf(applicationId, fileName));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return null;
      }

      throw error;
    }
  }

  async delete(applicationId: string, fileName: string): Promise<void> {
    await rm(this.pathOf(applicationId, fileName), { force: true });
  }

  private pathOf(applicationId: string, fileName: string): string {
    return join(this.rootDir, applicationId, fileName);
  }
}
