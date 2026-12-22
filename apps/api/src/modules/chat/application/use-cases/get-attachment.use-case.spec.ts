import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { AttachmentStorage } from "../../domain/attachment-storage";
import type { ChatRepository } from "../../domain/chat.repository";
import { GetAttachmentUseCase } from "./get-attachment.use-case";

const ARCHIVO = "0b9f7f4e-3c56-4c0e-9d52-6f1f0c8a7e21.png";

describe("GetAttachmentUseCase", () => {
  const contenido = Buffer.from("png");
  const repository = { isParty: vi.fn(), listMessages: vi.fn(), sendMessage: vi.fn() };
  const storage = { save: vi.fn(), read: vi.fn(), delete: vi.fn() };
  const useCase = new GetAttachmentUseCase(repository as ChatRepository, storage as AttachmentStorage, makeLogger());

  beforeEach(() => {
    repository.isParty.mockReset().mockResolvedValue(true);
    storage.read.mockReset().mockResolvedValue(contenido);
  });

  it("gives a party the bytes and the type of the file", async () => {
    expect(await useCase.execute("app-1", "u1", ARCHIVO)).toEqual({ content: contenido, contentType: "image/png" });
    expect(storage.read).toHaveBeenCalledWith("app-1", ARCHIVO);
  });

  it("never reads a name the storage did not write", async () => {
    expect(await useCase.execute("app-1", "u1", "../../x.png")).toBeNull();
    expect(storage.read).not.toHaveBeenCalled();
  });

  it("never reads a file for someone who is not a party", async () => {
    repository.isParty.mockResolvedValue(false);

    expect(await useCase.execute("app-1", "intruso", ARCHIVO)).toBeNull();
    expect(storage.read).not.toHaveBeenCalled();
  });

  it("returns null for a missing file", async () => {
    storage.read.mockResolvedValue(null);

    expect(await useCase.execute("app-1", "u1", ARCHIVO)).toBeNull();
  });
});
