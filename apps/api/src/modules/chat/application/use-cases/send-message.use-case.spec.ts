import type { Message } from "@repo/models";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { AttachmentStorage } from "../../domain/attachment-storage";
import type { ChatRepository } from "../../domain/chat.repository";
import { type ChatAttachmentUpload, SendMessageUseCase } from "./send-message.use-case";

const MENSAJE = { id: "m1", contenido: "hola" } as Message;
const ADJUNTO: ChatAttachmentUpload = { originalName: "Mi CV.pdf", extension: ".pdf", content: Buffer.from("pdf") };

describe("SendMessageUseCase", () => {
  const repository = { isParty: vi.fn(), listMessages: vi.fn(), sendMessage: vi.fn() };
  const storage = { save: vi.fn(), read: vi.fn(), delete: vi.fn() };
  const useCase = new SendMessageUseCase(repository as ChatRepository, storage as AttachmentStorage, makeLogger());

  beforeEach(() => {
    repository.isParty.mockReset().mockResolvedValue(true);
    repository.sendMessage.mockReset().mockResolvedValue(MENSAJE);
    storage.save.mockReset().mockResolvedValue("stored.pdf");
    storage.delete.mockReset().mockResolvedValue(undefined);
  });

  it("sends a text message without touching the storage", async () => {
    expect(await useCase.execute("app-1", "u1", { contenido: " hola " })).toBe(MENSAJE);

    expect(repository.sendMessage).toHaveBeenCalledWith("app-1", "u1", { contenido: "hola" });
    expect(storage.save).not.toHaveBeenCalled();
  });

  it("stores the attachment and links it under the caption", async () => {
    await useCase.execute("app-1", "u1", { contenido: "Te lo paso" }, ADJUNTO);

    expect(storage.save).toHaveBeenCalledWith("app-1", ".pdf", ADJUNTO.content);
    expect(repository.sendMessage).toHaveBeenCalledWith("app-1", "u1", {
      contenido: "Te lo paso\n[Archivo: Mi CV.pdf](/chat/app-1/attachments/stored.pdf)",
    });
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it("leaves out the caption the web writes for a file sent alone", async () => {
    await useCase.execute("app-1", "u1", { contenido: "Adjunto: Mi CV.pdf" }, ADJUNTO);

    expect(repository.sendMessage).toHaveBeenCalledWith("app-1", "u1", { contenido: "[Archivo: Mi CV.pdf](/chat/app-1/attachments/stored.pdf)" });
  });

  it("stores nothing for someone who is not a party", async () => {
    repository.isParty.mockResolvedValue(false);

    expect(await useCase.execute("app-1", "intruso", { contenido: "hola" }, ADJUNTO)).toBeNull();

    expect(storage.save).not.toHaveBeenCalled();
    expect(repository.sendMessage).not.toHaveBeenCalled();
  });

  it("deletes the stored file when the message is refused", async () => {
    repository.sendMessage.mockResolvedValue(null);

    expect(await useCase.execute("app-1", "u1", { contenido: "hola" }, ADJUNTO)).toBeNull();
    expect(storage.delete).toHaveBeenCalledWith("app-1", "stored.pdf");
  });

  it("deletes the stored file and rethrows when the message fails", async () => {
    repository.sendMessage.mockRejectedValue(new Error("db down"));

    await expect(useCase.execute("app-1", "u1", { contenido: "hola" }, ADJUNTO)).rejects.toThrow("db down");
    expect(storage.delete).toHaveBeenCalledWith("app-1", "stored.pdf");
  });
});
