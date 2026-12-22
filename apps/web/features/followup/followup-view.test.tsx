import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FollowupItem, FollowupListResponse } from "@/models";
import { EResult } from "@/models";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { clearAuthToken, setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/followup.service", () => ({
  followup_service: { list: vi.fn(), markDone: vi.fn() },
}));

import { auth_service } from "@/services/auth.service";
import { followup_service } from "@/services/followup.service";
import { FollowupView } from "./followup-view";

vi.mock("@/services/auth.service", () => ({
  auth_service: { me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() },
}));

const CRITICAL_ITEM: FollowupItem = {
  ramaId: "r1",
  company: "Mercado Libre",
  role: "Senior Frontend Engineer",
  status: "RRHH",
  lastUpdated: "2024-01-01",
  daysSince: 20,
  urgency: "critical",
  contacto: { rol: "recruiter", nombre: "Laura García", email: "l.garcia@meli.com" },
};

const OK_ITEM: FollowupItem = {
  ramaId: "r2",
  company: "Globant",
  role: "React Developer",
  status: "Enviado",
  lastUpdated: "2024-01-15",
  daysSince: 2,
  urgency: "ok",
  contacto: null,
};

/** A published branch, as its responsible Recruiter gets it. */
const PUBLICADA_ITEM: FollowupItem = {
  ramaId: "r3",
  company: "Acme",
  role: "Backend Engineer",
  status: "Entrevista Técnica",
  lastUpdated: "2024-01-05",
  daysSince: 9,
  urgency: "warn",
  contacto: { rol: "postulante", nombre: "Alan Turing", email: "alan@example.com" },
};

const BASE_RESPONSE: FollowupListResponse = {
  items: [CRITICAL_ITEM, OK_ITEM],
  summary: { critical: 1, warn: 0, ok: 1 },
  thresholds: { warn: 7, critical: 15 },
};

const AFTER_DONE_RESPONSE: FollowupListResponse = {
  items: [OK_ITEM],
  summary: { critical: 0, warn: 0, ok: 1 },
  thresholds: { warn: 7, critical: 15 },
};

const LABELS = ["Seguimiento", "Después de la entrevista técnica", "Proceso demorado"];

function answerWith(items: FollowupItem[], thresholds = { warn: 7, critical: 15 }) {
  const summary = { critical: 0, warn: 0, ok: 0 };
  for (const item of items) {
    summary[item.urgency] += 1;
  }

  vi.mocked(followup_service.list).mockResolvedValue({ type: EResult.SUCCESS, value: { items, summary, thresholds }, status: 200 });
}

describe("FollowupView", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.mocked(followup_service.list).mockReset();
    vi.mocked(auth_service.me).mockReset();
    vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(ALL_POSTULANTE_CODES), status: 200 });
    setAuthToken("test-token");
  });

  afterEach(() => {
    clearAuthToken();
  });

  it("groups active branches by urgency, shows the recruiter contact, and removes a row once marked done", async () => {
    const user = userEvent.setup();
    vi.mocked(followup_service.list)
      .mockResolvedValueOnce({ type: EResult.SUCCESS, value: BASE_RESPONSE, status: 200 })
      .mockResolvedValueOnce({ type: EResult.SUCCESS, value: AFTER_DONE_RESPONSE, status: 200 });
    vi.mocked(followup_service.markDone).mockResolvedValue({
      type: EResult.SUCCESS,
      value: { id: "rec-1", ramaId: "r1", fechaVencimiento: "2024-01-21", diasInactividad: 20, estado: "resuelto" },
      status: 200,
    });

    renderWithClient(<FollowupView />);

    expect(await screen.findByText("Mercado Libre")).toBeInTheDocument();
    expect(screen.getByText("Globant")).toBeInTheDocument();
    expect(screen.getByText("Laura García")).toBeInTheDocument();
    expect(screen.getByText("Ghosting crítico")).toBeInTheDocument();

    // Only the branch past the warning period has something to silence.
    await user.click(await screen.findByRole("button", { name: "Hecho" }));

    expect(followup_service.markDone).toHaveBeenCalledWith("r1");
    await waitFor(() => {
      expect(screen.queryByText("Mercado Libre")).not.toBeInTheDocument();
    });
    expect(screen.getByText("Globant")).toBeInTheDocument();
  });

  it("shows the thresholds the API applies, with no selector", async () => {
    answerWith([CRITICAL_ITEM], { warn: 4, critical: 9 });

    renderWithClient(<FollowupView />);

    expect(await screen.findByText("Alerta a los 4 días · crítico a los 9")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("fills the Recruiter's templates for the Postulante of a published branch, and links to their chat", async () => {
    vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(RECRUITER_CODES), status: 200 });
    answerWith([PUBLICADA_ITEM]);
    const user = userEvent.setup();

    renderWithClient(<FollowupView />);

    expect(await screen.findByRole("link", { name: "Ir al chat" })).toHaveAttribute("href", "/branches/r3");
    for (const label of LABELS) {
      await user.click(screen.getByRole("button", { name: label }));
      expect(screen.getByLabelText("Asunto")).not.toHaveTextContent("[");
      expect(screen.getByLabelText("Cuerpo")).toHaveTextContent("Hola Alan Turing,");
      expect(screen.getByLabelText("Cuerpo")).toHaveTextContent("Saludos, Ada Lovelace");
      expect(screen.getByLabelText("Cuerpo")).not.toHaveTextContent("[");
    }
  });

  it("opens the filled template in the mail program", async () => {
    vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(RECRUITER_CODES), status: 200 });
    answerWith([PUBLICADA_ITEM]);

    renderWithClient(<FollowupView />);

    await screen.findByText("Plantillas de Follow-up");
    await waitFor(() => expect(screen.getByLabelText("Cuerpo")).toHaveTextContent("Ada Lovelace"));
    const href = screen.getByRole("link", { name: "Abrir en el correo" }).getAttribute("href") ?? "";
    const subject = "Tu postulación a Backend Engineer en Acme";
    expect(href.startsWith(`mailto:alan@example.com?subject=${encodeURIComponent(subject)}&body=`)).toBe(true);
    expect(href).not.toMatch(/[\s[\]]/);
    expect(new URL(href).searchParams.get("body")).toBe(screen.getByLabelText("Cuerpo").textContent);
    expect(screen.queryByRole("button", { name: "Copiar texto" })).not.toBeInTheDocument();
  });

  it("writes for the branch picked, with the Postulante's templates and the text to copy when there is no email", async () => {
    answerWith([CRITICAL_ITEM, OK_ITEM]);
    const user = userEvent.setup();

    renderWithClient(<FollowupView />);

    // The first one is selected.
    expect(await screen.findByRole("button", { name: "Escribir sobre Mercado Libre" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("link", { name: "Abrir en el correo" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ir al chat" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Escribir sobre Globant" }));

    for (const label of LABELS) {
      await user.click(screen.getByRole("button", { name: label }));
      expect(screen.getByLabelText("Asunto")).not.toHaveTextContent("[");
      expect(screen.getByLabelText("Cuerpo")).toHaveTextContent("Hola equipo de selección,");
      expect(screen.getByLabelText("Cuerpo")).not.toHaveTextContent("[");
    }
    expect(screen.queryByRole("link", { name: "Abrir en el correo" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Copiar texto" }));

    expect(await screen.findByRole("button", { name: "Texto copiado" })).toBeInTheDocument();
    await expect(navigator.clipboard.readText()).resolves.toBe(screen.getByLabelText("Cuerpo").textContent);
  });

  it("offers no template when there is nothing to follow up", async () => {
    answerWith([]);

    renderWithClient(<FollowupView />);

    expect(await screen.findByText("No hay aplicaciones activas")).toBeInTheDocument();
    expect(screen.queryByText("Plantillas de Follow-up")).not.toBeInTheDocument();
  });
});
