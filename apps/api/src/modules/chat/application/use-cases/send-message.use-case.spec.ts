import type { EventEmitter2 } from "@nestjs/event-emitter";
import type { Message } from "@repo/models";
import { describe, expect, it, vi } from "vitest";
import { makeLogger } from "../../../../../test/setup/doubles";
import type { ChatRepository } from "../../domain/chat.repository";
import { MENSAJE_ENVIADO_EVENT } from "../../domain/events/mensaje-enviado.event";
import { SendMessageUseCase } from "./send-message.use-case";

const message = { id: "m1", contenido: "Hola" } as Message;

function setup(resultado: Awaited<ReturnType<ChatRepository["sendMessage"]>>) {
  const repo: ChatRepository = { listMessages: vi.fn(), sendMessage: vi.fn().mockResolvedValue(resultado) };
  const emitter = { emit: vi.fn() } as unknown as EventEmitter2;

  return { emitter, useCase: new SendMessageUseCase(repo, makeLogger(), emitter) };
}

describe("SendMessageUseCase", () => {
  it("announces the message to the other party, without its text", async () => {
    const { emitter, useCase } = setup({ message, destinatarioId: "r1" });

    await expect(useCase.execute("rama-1", "p1", { contenido: "Hola" })).resolves.toBe(message);
    expect(emitter.emit).toHaveBeenCalledExactlyOnceWith(MENSAJE_ENVIADO_EVENT, { mensajeId: "m1", ramaId: "rama-1", autorId: "p1", destinatarioId: "r1" });
  });

  it("announces nothing when the branch has no Recruiter", async () => {
    const { emitter, useCase } = setup({ message, destinatarioId: null });

    await expect(useCase.execute("rama-1", "p1", { contenido: "Hola" })).resolves.toBe(message);
    expect(emitter.emit).not.toHaveBeenCalled();
  });

  it("returns null for a branch the sender takes no part in", async () => {
    const { emitter, useCase } = setup(null);

    await expect(useCase.execute("rama-1", "x", { contenido: "Hola" })).resolves.toBeNull();
    expect(emitter.emit).not.toHaveBeenCalled();
  });
});
