import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, EResult, type Message } from "@/models";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { clearAuthToken, setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/chat.service", () => ({
  chat_service: { listMessages: vi.fn(), sendMessage: vi.fn(), getAttachment: vi.fn() },
}));

vi.mock("@/services/auth.service", () => ({
  auth_service: { me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() },
}));

import { ApplicationChat } from "@/features/chat/application-chat";
import { auth_service } from "@/services/auth.service";
import { chat_service } from "@/services/chat.service";

const STORED = "0b9f7f4e-3c56-4c0e-9d52-6f1f0c8a7e21";
const OBJECT_URL = "blob:http://localhost/attachment";
const UNAVAILABLE = "Adjunto no disponible";
/** The attachment waits for the messages and then for the session, and a role query is slow in jsdom on a busy machine. */
const SLOW = { timeout: 4000 };

function messageWith(contenido: string): Message {
  return { id: "m1", conversacionId: "c1", usuarioId: "other", contenido, createdAt: new Date("2026-12-21T10:00:00Z"), leidoAt: null };
}

function renderChat(contenido: string, codes: string[] = ALL_POSTULANTE_CODES) {
  vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(codes), status: 200 });
  vi.mocked(chat_service.listMessages).mockResolvedValue({ type: EResult.SUCCESS, value: [messageWith(contenido)], status: 200 });

  return renderWithClient(<ApplicationChat applicationId="app-1" canCompose currentUserId="me" />);
}

describe("ApplicationChat attachments", () => {
  isolateLocalStorage();

  beforeEach(() => {
    // jsdom implements none of these.
    Element.prototype.scrollTo = vi.fn();
    URL.createObjectURL = vi.fn(() => OBJECT_URL);
    URL.revokeObjectURL = vi.fn();
    vi.mocked(auth_service.me).mockReset();
    vi.mocked(chat_service.listMessages).mockReset();
    vi.mocked(chat_service.getAttachment)
      .mockReset()
      .mockResolvedValue({ type: EResult.SUCCESS, value: new Blob(["bytes"]), status: 200 });
    setAuthToken("test-token");
  });

  afterEach(() => {
    clearAuthToken();
    vi.restoreAllMocks();
  });

  it("requests an image through the guarded route and shows it from an object URL", async () => {
    renderChat(`Mirá\n[Archivo: foto.png](/chat/app-1/attachments/${STORED}.png)`);

    expect(await screen.findByRole("img", { name: "foto.png" }, SLOW)).toHaveAttribute("src", OBJECT_URL);
    expect(chat_service.getAttachment).toHaveBeenCalledWith("app-1", `${STORED}.png`, expect.any(AbortSignal));
    expect(screen.getByText("Mirá")).toBeInTheDocument();
  });

  it("asks for the open Application's file, whatever Application the message names", async () => {
    renderChat(`[Archivo: foto.png](/chat/app-2/attachments/${STORED}.png)`);

    await screen.findByRole("img", { name: "foto.png" }, SLOW);
    expect(chat_service.getAttachment).toHaveBeenCalledWith("app-1", `${STORED}.png`, expect.any(AbortSignal));
  });

  it("asks the same route for a link written while uploads were public", async () => {
    renderChat("[Archivo: foto.png](/uploads/chat/1797390715866-59210.png)");

    await screen.findByRole("img", { name: "foto.png" }, SLOW);
    expect(chat_service.getAttachment).toHaveBeenCalledWith("app-1", "1797390715866-59210.png", expect.any(AbortSignal));
  });

  it("says when an image is not available", async () => {
    vi.mocked(chat_service.getAttachment).mockResolvedValue({ type: EResult.ERROR, value: new ApiError({ response: { status: 404 } } as never), status: 404 });
    renderChat(`[Archivo: foto.png](/chat/app-1/attachments/${STORED}.png)`);

    expect(await screen.findByText(UNAVAILABLE, undefined, SLOW)).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "foto.png" })).not.toBeInTheDocument();
  });

  it("downloads any other file only when asked, under its original name", async () => {
    const saved: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      saved.push(`${this.download} ${this.href}`);
    });
    renderChat(`[Archivo: Mi CV.pdf](/chat/app-1/attachments/${STORED}.pdf)`);

    const button = await screen.findByRole("button", { name: "Mi CV.pdf" }, SLOW);
    expect(chat_service.getAttachment).not.toHaveBeenCalled();
    await userEvent.click(button);

    await waitFor(() => expect(saved).toEqual([`Mi CV.pdf ${OBJECT_URL}`]));
    expect(chat_service.getAttachment).toHaveBeenCalledWith("app-1", `${STORED}.pdf`, expect.any(AbortSignal));
  });

  it("says when any other file is not available", async () => {
    vi.mocked(chat_service.getAttachment).mockResolvedValue({ type: EResult.ERROR, value: new ApiError({ response: { status: 404 } } as never), status: 404 });
    renderChat(`[Archivo: Mi CV.pdf](/chat/app-1/attachments/${STORED}.pdf)`);

    await userEvent.click(await screen.findByRole("button", { name: "Mi CV.pdf" }, SLOW));

    expect(await screen.findByText(UNAVAILABLE, undefined, SLOW)).toBeInTheDocument();
  });

  it.each(["foto.png", "Mi CV.pdf"])("without chat.viewAttachment shows only the name of %s", async (name) => {
    renderChat(
      `[Archivo: ${name}](/chat/app-1/attachments/${STORED}${name.slice(-4)})`,
      ALL_POSTULANTE_CODES.filter((code) => code !== "chat.viewAttachment"),
    );

    expect(await screen.findByText(name)).toBeInTheDocument();
    // The name also shows while the session loads, so wait for it before asserting what is absent.
    await waitFor(() => expect(auth_service.me).toHaveResolved());
    expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    expect(screen.queryByRole("img", { name })).not.toBeInTheDocument();
    expect(chat_service.getAttachment).not.toHaveBeenCalled();
  });
});
