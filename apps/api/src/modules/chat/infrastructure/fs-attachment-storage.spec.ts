import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { storedContentType } from "../domain/chat-attachment";
import { FsAttachmentStorage } from "./fs-attachment-storage";

describe("FsAttachmentStorage", () => {
  const contenido = Buffer.from([137, 80, 78, 71, 0, 255]);
  let rootDir: string;
  let storage: FsAttachmentStorage;

  beforeEach(async () => {
    rootDir = await mkdtemp(join(tmpdir(), "chat-"));
    storage = new FsAttachmentStorage(rootDir);
  });

  afterEach(async () => {
    await rm(rootDir, { recursive: true, force: true });
  });

  it("reads back the bytes it saved, under a name it recognizes later", async () => {
    const fileName = await storage.save("app-1", ".png", contenido);

    expect(storedContentType(fileName)).toBe("image/png");
    expect(await storage.read("app-1", fileName)).toEqual(contenido);
  });

  it("does not find a file through another Application", async () => {
    const fileName = await storage.save("app-1", ".png", contenido);

    expect(await storage.read("app-2", fileName)).toBeNull();
  });

  it("deletes a file, and accepts one already gone", async () => {
    const fileName = await storage.save("app-1", ".png", contenido);

    await storage.delete("app-1", fileName);
    await storage.delete("app-1", fileName);

    expect(await storage.read("app-1", fileName)).toBeNull();
  });
});
