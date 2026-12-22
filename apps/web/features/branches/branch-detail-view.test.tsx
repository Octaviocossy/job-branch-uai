import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Application } from "@/models";
import { EResult } from "@/models";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { clearAuthToken, setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/applications.service", () => ({
  applications_service: { list: vi.fn(), getById: vi.fn(), create: vi.fn(), clone: vi.fn(), archive: vi.fn(), addHito: vi.fn() },
}));

vi.mock("@/services/chat.service", () => ({
  chat_service: { listMessages: vi.fn(), sendMessage: vi.fn() },
}));

vi.mock("@/services/auth.service", () => ({
  auth_service: { me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() },
}));

import { BranchDetailView } from "@/features/branches/branch-detail-view";
import { applications_service } from "@/services/applications.service";
import { auth_service } from "@/services/auth.service";
import { chat_service } from "@/services/chat.service";

const MELI: Application = {
  id: "app-1",
  company: "Mercado Libre",
  role: "Senior Frontend Engineer",
  status: "RRHH",
  cvVersion: "v2.1 — React + TypeScript",
  appliedDate: "2024-01-01",
  lastUpdated: "2024-01-02",
  techStack: ["React", "TypeScript"],
  timeline: [],
};

const MESSAGE_BOX = "Escribí un mensaje...";

function signInWith(codes: string[]) {
  vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(codes), status: 200 });
}

describe("BranchDetailView chat", () => {
  isolateLocalStorage();

  beforeEach(() => {
    // jsdom does not implement scrollTo, which the chat calls to follow the last message.
    Element.prototype.scrollTo = vi.fn();
    vi.mocked(applications_service.getById).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: MELI, status: 200 });
    vi.mocked(chat_service.listMessages).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: [], status: 200 });
    vi.mocked(auth_service.me).mockReset();
    setAuthToken("test-token");
  });

  afterEach(() => {
    clearAuthToken();
  });

  it("shows the chat with its message box to a Persona that may read and send", async () => {
    signInWith(ALL_POSTULANTE_CODES);
    renderWithClient(<BranchDetailView id="app-1" />);

    expect(await screen.findByPlaceholderText(MESSAGE_BOX)).toBeInTheDocument();
  });

  it("shows a read-only chat without chat.send", async () => {
    signInWith(ALL_POSTULANTE_CODES.filter((code) => code !== "chat.send"));
    renderWithClient(<BranchDetailView id="app-1" />);

    expect(await screen.findByText("Todavía no hay mensajes")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(MESSAGE_BOX)).not.toBeInTheDocument();
  });

  it("neither shows the chat nor requests its messages without chat.list", async () => {
    signInWith(ALL_POSTULANTE_CODES.filter((code) => code !== "chat.list"));
    renderWithClient(<BranchDetailView id="app-1" />);

    // The clone button appears once the session's permissions are loaded.
    expect(await screen.findByRole("button", { name: /Clonar/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Minimizar chat/ })).not.toBeInTheDocument();
    expect(chat_service.listMessages).not.toHaveBeenCalled();
  });
});

describe("BranchDetailView dates", () => {
  isolateLocalStorage();

  it("shows the day of the application whatever the time zone", async () => {
    vi.mocked(applications_service.getById).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: MELI, status: 200 });
    vi.mocked(chat_service.listMessages).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: [], status: 200 });
    signInWith(ALL_POSTULANTE_CODES);
    setAuthToken("test-token");

    renderWithClient(<BranchDetailView id={MELI.id} />);

    expect(await screen.findByText(/Aplicado el 1 de enero de 2024/)).toBeInTheDocument();
    clearAuthToken();
  });
});
